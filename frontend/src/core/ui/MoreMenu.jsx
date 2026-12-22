import React, { useEffect, useRef, useState } from 'react';

/** Pulsante "⋯" con le azioni secondarie. `items`: [{ label, onSelect, disabled? }]. */
export function MoreMenu({ items, label = 'Altre azioni' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    rootRef.current.querySelector('[role="menuitem"]:not([disabled])')?.focus();
    const onOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const onKeyDown = (event) => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const nodes = [...rootRef.current.querySelectorAll('[role="menuitem"]:not([disabled])')];
      const step = event.key === 'ArrowDown' ? 1 : -1;
      nodes[(nodes.indexOf(document.activeElement) + step + nodes.length) % nodes.length]?.focus();
    }
  };

  return (
    <div className="more-menu" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        type="button"
        ref={buttonRef}
        className="btn btn-ghost btn-sm"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((v) => !v)}
      >
        ⋯
      </button>
      {open ? (
        <div className="more-menu-list" role="menu">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
