import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const noop = () => {};
const ToastContext = createContext(null);

const DEFAULT_MS = 4000;
const ERROR_MS = 8000;

/** Avvisi non bloccanti. Gli errori usano role="alert", il resto role="status". */
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    (message, { type = 'info', duration } = {}) => {
      seq.current += 1;
      const id = seq.current;
      setItems((list) => [...list.slice(-3), { id, message, type }]);
      const ms = duration ?? (type === 'error' ? ERROR_MS : DEFAULT_MS);
      if (ms > 0) window.setTimeout(() => dismiss(id), ms);
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () =>
      Object.assign((message, opts) => toast(message, opts), {
        success: (m, o) => toast(m, { ...o, type: 'success' }),
        error: (m, o) => toast(m, { ...o, type: 'error' }),
        info: (m, o) => toast(m, { ...o, type: 'info' }),
        dismiss,
      }),
    [toast, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fb-toasts" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={`fb-toast fb-toast-${t.type}`}
            role={t.type === 'error' ? 'alert' : 'status'}
          >
            <span>{t.message}</span>
            <button type="button" className="fb-toast-close" aria-label="Chiudi avviso" onClick={() => dismiss(t.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

const fallbackToast = Object.assign(() => 0, { success: noop, error: noop, info: noop, dismiss: noop });

/** `const toast = useToast(); toast.error('...')`. Senza provider non fa nulla. */
export function useToast() {
  return useContext(ToastContext) || fallbackToast;
}
