import { describe, expect, it } from 'vitest';
import { computeLineAmount, computeQuoteTotals, computeSectionAmount, roundMoney } from './totals';

describe('totals', () => {
  it('roundMoney è HALF_UP', () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(NaN)).toBe(0);
  });

  it('riga computo: quantità x prezzo, arrotondata', () => {
    const section = { type: 'boq', boq_mode: 'quantities' };
    expect(computeLineAmount({ quantity: '3', unit_price: '1,005' }, section)).toBe(3.02);
    expect(computeLineAmount({ quantity: '2,5', unit_price: '10,10' }, section)).toBe(25.25);
  });

  it('computo a prezzi unitari non entra nel totale', () => {
    expect(computeSectionAmount({ type: 'boq', boq_mode: 'unit_prices', lines: [{}] })).toBe(0);
  });

  it('importo "1.250" in una sezione di testo vale 1250', () => {
    expect(computeSectionAmount({ type: 'text', amount: '1.250' })).toBe(1250);
  });

  it('sezione single: somma di righe arrotondate', () => {
    const section = {
      pricing_mode: 'single',
      lines: [{ unit_price: '0,1' }, { unit_price: '0,2' }],
    };
    expect(computeSectionAmount(section)).toBe(0.3);
  });

  it('totale preventivo separa le opzioni', () => {
    const totals = computeQuoteTotals([
      { id: 'a', type: 'text', amount: '1.250,50' },
      { id: 'b', type: 'text', amount: '100' },
      { id: 'c', type: 'text', amount: '300', is_optional: true },
    ]);
    expect(totals.total).toBe(1350.5);
    expect(totals.optionsTotal).toBe(300);
    expect(totals.bySection.a.amount).toBe(1250.5);
  });

  it('gestisce lista vuota', () => {
    expect(computeQuoteTotals([])).toEqual({ total: 0, optionsTotal: 0, bySection: {} });
  });
});
