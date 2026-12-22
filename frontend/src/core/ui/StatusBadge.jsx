import React from 'react';

/** Etichetta di stato. tone: 'neutral' | 'info' | 'ok' | 'warn' | 'danger'. */
export function StatusBadge({ tone = 'neutral', children }) {
  return <span className={`status-badge is-${tone}`}>{children}</span>;
}
