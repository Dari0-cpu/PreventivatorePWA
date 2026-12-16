import React from 'react';
import './print.css';

/**
 * Pagina A4 del documento. Il corpo scorre su più pagine; intestazione e piè di
 * pagina correnti si ripetono su ogni pagina con la tecnica della tabella
 * (`thead`/`tfoot` ripetuti dal browser in stampa).
 */
export function PrintDocument({ runningHeader = null, runningFooter = null, children, className = '', compact = false, ...rest }) {
  return (
    <div className={`pk-doc${compact ? ' pk-compact' : ''} ${className}`.trim()} {...rest}>
      <table className="pk-flow">
        {runningHeader ? (
          <thead>
            <tr>
              <td>
                <div className="pk-running-header">{runningHeader}</div>
              </td>
            </tr>
          </thead>
        ) : null}
        <tbody>
          <tr>
            <td>{children}</td>
          </tr>
        </tbody>
        {runningFooter ? (
          <tfoot>
            <tr>
              <td>
                <div className="pk-running-footer">{runningFooter}</div>
              </td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

/** Blocco con titolo: un gruppo di dati del documento. */
export function PrintSection({ title, children, className = '', keepTogether = false }) {
  return (
    <section className={`pk-section${keepTogether ? ' pk-avoid-break' : ''} ${className}`.trim()}>
      {title ? <h3 className="pk-section-title">{title}</h3> : null}
      {children}
    </section>
  );
}
