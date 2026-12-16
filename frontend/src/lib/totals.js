import { lineTotal, parseAmount, round2, sum } from '../core/money';

export { parseAmount };

/** Arrotondamento HALF_UP a 2 decimali (alias storico di round2). */
export const roundMoney = round2;

/** Calcola l'importo di una singola riga in base al tipo di sezione. */
export function computeLineAmount(line, section) {
  if (!line) return 0;
  const unitPrice = parseAmount(line.unit_price);

  if (section?.type === 'boq') {
    if (section.boq_mode === 'unit_prices') return 0;
    return lineTotal(line.quantity, unitPrice);
  }

  // Sezione testuale in modalità "single": ogni operazione ha il suo prezzo
  return round2(unitPrice);
}

/** Calcola l'importo totale di una sezione. */
export function computeSectionAmount(section) {
  if (!section) return 0;

  if (section.type === 'boq') {
    if (section.boq_mode === 'unit_prices') return 0;
    return sum((section.lines || []).map((line) => computeLineAmount(line, section)));
  }

  if (section.pricing_mode === 'single') {
    return sum((section.lines || []).map((line) => round2(parseAmount(line.unit_price))));
  }

  return round2(parseAmount(section.amount));
}

/**
 * Totali del preventivo: supporta sezioni testuali (totale o prezzo singolo)
 * e computi metrici estimativi. Le opzioni alternative restano fuori dal totale generale.
 */
export function computeQuoteTotals(sections = []) {
  const bySection = {};
  const totalParts = [];
  const optionParts = [];

  (sections || []).forEach((section) => {
    const amount = computeSectionAmount(section);
    bySection[section.id] = { amount };
    (section.is_optional ? optionParts : totalParts).push(amount);
  });

  return {
    total: sum(totalParts),
    optionsTotal: sum(optionParts),
    bySection,
  };
}