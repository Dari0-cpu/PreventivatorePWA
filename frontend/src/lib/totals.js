import { parseAmount } from './format';

export { parseAmount };

/**
 * Arrotondamento HALF_UP a 2 decimali. L'EPSILON compensa i casi
 * tipo 1.005 * 100 = 100.49999999999999.
 */
export function roundMoney(value) {
  if (!Number.isFinite(value)) return 0;
  const scaled = value * 100;
  const epsilon = Math.abs(scaled) * Number.EPSILON * 4;
  return Math.round(scaled + (scaled >= 0 ? epsilon : -epsilon)) / 100;
}

/** Calcola l'importo di una singola riga in base al tipo di sezione. */
export function computeLineAmount(line, section) {
  if (!line) return 0;
  const unitPrice = parseAmount(line.unit_price);

  if (section?.type === 'boq') {
    if (section.boq_mode === 'unit_prices') return 0;
    const qty = parseAmount(line.quantity);
    return roundMoney(qty * unitPrice);
  }

  // Sezione testuale in modalità "single": ogni operazione ha il suo prezzo
  return roundMoney(unitPrice);
}

/** Calcola l'importo totale di una sezione. */
export function computeSectionAmount(section) {
  if (!section) return 0;

  if (section.type === 'boq') {
    if (section.boq_mode === 'unit_prices') return 0;
    const sum = (section.lines || []).reduce(
      (acc, line) => acc + computeLineAmount(line, section),
      0,
    );
    return roundMoney(sum);
  }

  if (section.pricing_mode === 'single') {
    const sum = (section.lines || []).reduce(
      (acc, line) => acc + roundMoney(parseAmount(line.unit_price)),
      0,
    );
    return roundMoney(sum);
  }

  return roundMoney(parseAmount(section.amount));
}

/**
 * Totali del preventivo: supporta sezioni testuali (totale o prezzo singolo)
 * e computi metrici estimativi. Le opzioni alternative restano fuori dal totale generale.
 */
export function computeQuoteTotals(sections = []) {
  const bySection = {};
  let total = 0;
  let optionsTotal = 0;

  (sections || []).forEach((section) => {
    const amount = computeSectionAmount(section);
    bySection[section.id] = { amount };
    if (section.is_optional) {
      optionsTotal += amount;
    } else {
      total += amount;
    }
  });

  return {
    total: roundMoney(total),
    optionsTotal: roundMoney(optionsTotal),
    bySection,
  };
}