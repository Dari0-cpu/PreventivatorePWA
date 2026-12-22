import { useCallback, useState } from 'react';

/** Preferenza dell'interfaccia ricordata su questo dispositivo. */
export function useStored(key, fallback) {
  const [value, setValue] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  });
  const update = useCallback(
    (next) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* storage non disponibile: vale solo per questa sessione */
      }
    },
    [key],
  );
  return [value, update];
}
