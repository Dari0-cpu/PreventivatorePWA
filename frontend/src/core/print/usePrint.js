import { useCallback, useEffect, useRef, useState } from 'react';
import { marksSettled } from '../signatures/render';
import { sanitizeFileName } from './values';

/**
 * Flusso di stampa unico per tutti i documenti.
 *
 *   salva (con indicatore) -> prepara la schermata -> aspetta font e immagini
 *   -> imposta `document.title` (il browser lo usa come nome del PDF)
 *   -> stampa -> ripristina il titolo su `afterprint`.
 *
 * Si stampa SOLO l'area `.print-area` del documento attivo: il resto dell'app è
 * nascosto da `@media print` (vedi theme.css). "Scarica PDF" è il "Salva come PDF"
 * del browser: nessuna libreria che disegna il PDF a parte, quindi nessuna differenza
 * tra anteprima, stampa e file.
 */

export const ASSET_TIMEOUT_MS = 3000;
export const TITLE_RESTORE_MS = 120000; // rete di sicurezza: iOS non sempre lancia `afterprint`

/** Nome file dal tipo, numero e cliente: ("Preventivo", "12/2026", "Rossi Srl") -> "Preventivo_12-2026_Rossi_Srl". */
export function buildPrintFileName(...parts) {
  const clean = parts.map((part) => sanitizeFileName(part)).filter((part) => part && part !== 'Documento');
  return clean.length ? clean.join('_') : 'Documento';
}

function nextFrame(win) {
  return new Promise((resolve) => {
    if (typeof win.requestAnimationFrame === 'function') {
      win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()));
    } else {
      setTimeout(resolve, 32);
    }
  });
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);
}

/** Aspetta che i font siano pronti e le immagini del documento (firme, foto) decodificate. */
export async function waitForPrintAssets(doc = document, timeoutMs = ASSET_TIMEOUT_MS) {
  await withTimeout(marksSettled(), timeoutMs);
  const waits = [];
  if (doc.fonts?.ready) waits.push(doc.fonts.ready.catch(() => {}));

  const images = doc.querySelectorAll('.print-area img, .pk-doc img');
  images.forEach((img) => {
    if (img.complete && img.naturalWidth !== 0) return;
    if (typeof img.decode === 'function') {
      waits.push(img.decode().catch(() => {}));
    } else {
      waits.push(
        new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        }),
      );
    }
  });

  if (waits.length) await withTimeout(Promise.all(waits), timeoutMs);
}

/**
 * Esegue una stampa. Funzione semplice (senza React) per poterla provare da sola.
 * Ritorna { ok: true } oppure { ok: false, error } se il salvataggio fallisce
 * (in quel caso NON si stampa: meglio un avviso che un PDF di un documento non salvato).
 */
export async function runPrint({
  fileName,
  save,
  prepare,
  printFn = () => window.print(),
  win = typeof window !== 'undefined' ? window : undefined,
  doc = typeof document !== 'undefined' ? document : undefined,
} = {}) {
  try {
    await save?.();
  } catch (err) {
    return { ok: false, error: err?.message || 'Salvataggio non riuscito.' };
  }

  await prepare?.();
  if (win) await nextFrame(win); // lascia a React il tempo di ridisegnare l'area di stampa
  await waitForPrintAssets(doc);

  // Mai un documento che dovrebbe essere firmato e non lo è
  if (doc.querySelector(".print-area .sm-node:not([data-state='ready'])")) {
    return { ok: false, error: 'Timbro o firma non disponibili: controlla la connessione e riprova.' };
  }

  const name = typeof fileName === 'function' ? fileName() : fileName;
  const previousTitle = doc.title;
  let restored = false;
  let safetyTimer = null;

  const restore = () => {
    if (restored) return;
    restored = true;
    clearTimeout(safetyTimer);
    win?.removeEventListener('afterprint', restore);
    doc.title = previousTitle;
  };

  if (name) doc.title = sanitizeFileName(name);
  win?.addEventListener('afterprint', restore);
  safetyTimer = setTimeout(restore, TITLE_RESTORE_MS);

  try {
    await printFn();
  } catch (err) {
    restore();
    return { ok: false, error: err?.message || 'Stampa non riuscita.' };
  }
  return { ok: true };
}

/**
 * Hook: `const { print, isPrinting, error } = usePrint()`.
 * `print({ fileName, save, prepare })` — `fileName` testo o funzione, `save` salva il
 * documento (se fallisce non si stampa), `prepare` chiude pannelli/anteprime prima della stampa.
 */
export function usePrint(defaults = {}) {
  const [isPrinting, setIsPrinting] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const defaultsRef = useRef(defaults);

  useEffect(() => {
    defaultsRef.current = defaults;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const print = useCallback(async (options = {}) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setIsPrinting(true);
    setError('');
    try {
      const result = await runPrint({ ...defaultsRef.current, ...options });
      if (!result.ok && mountedRef.current) setError(result.error);
      return result.ok;
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setIsPrinting(false);
    }
  }, []);

  const clearError = useCallback(() => setError(''), []);

  return { print, isPrinting, error, clearError };
}
