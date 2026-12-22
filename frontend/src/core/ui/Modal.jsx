import React, { useEffect, useId, useRef } from 'react';

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled])';

/** Finestra modale: Esc e clic fuori chiudono, il fuoco resta dentro e torna dov'era. */
export function Modal({ title, onClose, children, className = '', hideTitle = false }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;
    if (!node.contains(document.activeElement)) (node.querySelector('[data-autofocus]') || node).focus();
    return () => previous?.focus?.();
  }, []);

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = [...ref.current.querySelectorAll(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="ui-backdrop no-print" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        className={`ui-modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className={hideTitle ? 'fb-sr-only' : 'ui-modal-head'}>
          <h2 id={titleId}>{title}</h2>
          {hideTitle ? null : (
            <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Chiudi">
              ✕
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
