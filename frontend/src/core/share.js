/** Collegamenti per contattare un cliente: WhatsApp, email, telefono, mappa. */

/** Numero in formato internazionale senza "+": "348 3352372" -> "393483352372" ('' se non valido). */
export function normalizePhone(phone) {
  const raw = String(phone ?? '').trim();
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (raw.startsWith('+')) return digits.length >= 8 ? digits : '';
  if (digits.startsWith('00')) return digits.length >= 10 ? digits.slice(2) : '';
  if (digits.startsWith('39') && digits.length >= 12) return digits;
  if (digits.length < 6 || digits.length > 11) return '';
  digits = `39${digits}`;
  return digits;
}

/** Senza numero WhatsApp chiede a chi inviare il messaggio. */
export function whatsappUrl(phone, text = '') {
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalizePhone(phone)}${query}`;
}

export function mailtoUrl(email, subject = '', body = '') {
  const params = [
    subject && `subject=${encodeURIComponent(subject)}`,
    body && `body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`,
  ].filter(Boolean);
  const to = encodeURIComponent(String(email ?? '').trim()).replace(/%40/g, '@');
  return `mailto:${to}${params.length ? `?${params.join('&')}` : ''}`;
}

export function telUrl(phone) {
  const number = normalizePhone(phone);
  return number ? `tel:+${number}` : '';
}

export function mapsUrl(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
