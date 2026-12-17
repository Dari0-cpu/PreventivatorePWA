import React from 'react';
import { formatEuro } from '../../core/money';

/** Barra fissa in basso nella vista editor: riepilogo importi e azione rapida PDF. */
export function TotalsBar({ totals, onPrint, onOpenPreview, isPrinting }) {
  return (
    <div className="tp-totals no-print">
      <div className="tp-totals-inner">
        {totals.optionsTotal !== 0 ? (
          <div className="totals-metric totals-hide-sm">
            <span className="eyebrow">Opzioni escluse</span>
            <span className="amount">{formatEuro(totals.optionsTotal)}</span>
          </div>
        ) : null}

        {totals.unitPriced > 0 ? (
          <div className="totals-metric totals-hide-sm">
            <span className="eyebrow">Prezzi unitari esclusi</span>
            <span className="amount">{totals.unitPriced}</span>
          </div>
        ) : null}

        <div className="totals-grand">
          <span className="eyebrow">Totale preventivo</span>
          <span className="amount">{formatEuro(totals.total)}</span>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm preview-mobile-trigger"
          onClick={onOpenPreview}
        >
          Anteprima
        </button>
        <button type="button" className="btn btn-primary" onClick={onPrint} disabled={isPrinting}>
          Stampa / PDF
        </button>
      </div>
    </div>
  );
}