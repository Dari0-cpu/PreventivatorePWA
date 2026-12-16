import DOMPurify from 'dompurify';

/**
 * Sanificazione dell'HTML dei documenti (corpo delle sezioni del preventivo).
 * Il testo formattato arriva da editor, da JSON importati e da note: va
 * ripulito sempre prima di essere mostrato o rimesso nell'editor.
 * Restano i tag di formattazione; script, handler (`onerror`...), iframe,
 * `javascript:` e simili vengono tolti.
 */

const CONFIG = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select'],
  FORBID_ATTR: ['style'],
};

/** HTML sicuro. Senza DOM disponibile restituisce stringa vuota (mai HTML non verificato). */
export function sanitizeHtml(html) {
  if (html === null || html === undefined || html === '') return '';
  if (!DOMPurify.isSupported) return '';
  return DOMPurify.sanitize(String(html), CONFIG);
}

/** Copia del preventivo con `body` di ogni sezione sanificato. */
export function sanitizeQuoteDoc(quote) {
  if (!quote || typeof quote !== 'object' || !Array.isArray(quote.sections)) return quote;
  return {
    ...quote,
    sections: quote.sections.map((section) =>
      section && typeof section === 'object' && section.body !== undefined
        ? { ...section, body: sanitizeHtml(section.body) }
        : section,
    ),
  };
}
