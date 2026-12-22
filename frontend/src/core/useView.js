import { useEffect, useRef, useState } from 'react';
import { buildHash, parseHash } from './router';

/**
 * Schermata aperta, legata alla cronologia del browser: ogni cambio aggiunge una voce
 * (`#/calendar`), così il tasto Indietro torna alla schermata precedente invece di uscire.
 * `isValid` deve essere una funzione stabile.
 */
export function useView(defaultView, isValid) {
  const read = () => {
    const id = parseHash(window.location.hash).path.slice(1);
    return isValid(id) ? id : null;
  };
  const [view, setView] = useState(() => read() || defaultView);
  const first = useRef(true);

  useEffect(() => {
    const replace = first.current;
    first.current = false;
    if (read() === view) return;
    window.history[replace ? 'replaceState' : 'pushState'](null, '', buildHash(view));
    // `read` dipende solo da `isValid`, stabile
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    const onPop = () => setView(read() || defaultView);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultView, isValid]);

  return [view, setView];
}
