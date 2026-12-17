import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Conferma',
  cancelLabel = 'Annulla',
  danger = false,
  onConfirm,
  onCancel,
}) {
  const confirmRef = useRef(null);
  const cancelRef = useRef(null);
  const restoreRef = useRef(null);

  useEffect(() => {
    restoreRef.current = document.activeElement;
    // Le azioni distruttive partono dal pulsante sicuro.
    (danger ? cancelRef : confirmRef).current?.focus();
    return () => restoreRef.current?.focus?.();
  }, [danger]);

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCancel();
    } else if (event.key === 'Tab') {
      const a = cancelRef.current;
      const b = confirmRef.current;
      if (event.shiftKey && document.activeElement === a) {
        event.preventDefault();
        b.focus();
      } else if (!event.shiftKey && document.activeElement === b) {
        event.preventDefault();
        a.focus();
      }
    }
  };

  return (
    <div className="fb-backdrop" onClick={onCancel} onKeyDown={onKeyDown}>
      <div
        className="fb-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="fb-dialog-title"
        aria-describedby="fb-dialog-msg"
        onClick={(e) => e.stopPropagation()}
      >
        {title ? <h2 id="fb-dialog-title" className="fb-dialog-title">{title}</h2> : <span id="fb-dialog-title" hidden>Conferma</span>}
        <p id="fb-dialog-msg" className="fb-dialog-msg">{message}</p>
        <div className="fb-dialog-actions">
          <button type="button" ref={cancelRef} className="btn btn-ghost btn-sm" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            ref={confirmRef}
            className={`btn btn-sm ${danger ? 'btn-danger fb-danger' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Fornisce `useConfirm()`: restituisce una Promise<boolean>. */
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        const opts = typeof options === 'string' ? { message: options } : options;
        setRequest({ ...opts, resolve });
      }),
    [],
  );

  const settle = (value) => {
    request?.resolve(value);
    setRequest(null);
  };

  const api = useMemo(() => confirm, [confirm]);

  return (
    <ConfirmContext.Provider value={api}>
      {children}
      {request ? (
        <ConfirmDialog {...request} onConfirm={() => settle(true)} onCancel={() => settle(false)} />
      ) : null}
    </ConfirmContext.Provider>
  );
}

const fallbackConfirm = (options) => {
  const message = typeof options === 'string' ? options : options?.message;
  return Promise.resolve(typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(message) : false);
};

/** `const confirm = useConfirm(); if (await confirm({ message, danger: true })) ...`. Senza provider usa window.confirm. */
export function useConfirm() {
  return useContext(ConfirmContext) || fallbackConfirm;
}
