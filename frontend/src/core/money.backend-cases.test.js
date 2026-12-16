import { describe, expect, it } from 'vitest';
import { lineTotal, sum, vat } from './money';
import { computeQuoteTotals } from '../modules/preventivo/model';

/**
 * Casi limite portati da backend/test_calculations.py (FastAPI eliminato in Fase 1.8).
 * Riga = quantità x prezzo arrotondato; IVA arrotondata riga per riga; poi somme.
 */
function totalsWithVat(sections) {
  const nets = [];
  const vats = [];
  sections
    .filter((section) => !section.is_optional)
    .forEach((section) =>
      section.lines.forEach((line) => {
        const net = lineTotal(line.qty, line.unit_price);
        nets.push(net);
        vats.push(vat(net, line.vat_rate));
      }),
    );
  const total_net = sum(nets);
  const total_vat = sum(vats);
  return { total_net, total_vat, total_gross: sum([total_net, total_vat]) };
}

describe('casi limite dal vecchio backend', () => {
  it('quantità decimali e IVA arrotondata HALF_UP (2,5 h x 45,50, IVA 22%)', () => {
    const result = totalsWithVat([
      { lines: [{ qty: '2.5', unit_price: '45.50', vat_rate: 22 }] },
    ]);
    expect(result).toEqual({ total_net: 113.75, total_vat: 25.03, total_gross: 138.78 });
  });

  it('aliquote IVA miste 10% e 22% nello stesso preventivo', () => {
    const result = totalsWithVat([
      {
        lines: [
          { qty: 1, unit_price: '2000.00', vat_rate: 10 },
          { qty: 2, unit_price: '150.00', vat_rate: 22 },
        ],
      },
    ]);
    expect(result).toEqual({ total_net: 2300, total_vat: 266, total_gross: 2566 });
  });

  it('le sezioni opzionali non entrano nei totali (IVA)', () => {
    const result = totalsWithVat([
      { lines: [{ qty: 1, unit_price: '6140.00', vat_rate: 10 }] },
      { is_optional: true, lines: [{ qty: 1, unit_price: '9680.00', vat_rate: 10 }] },
    ]);
    expect(result).toEqual({ total_net: 6140, total_vat: 614, total_gross: 6754 });
  });

  it('le opzioni restano fuori anche dal totale del preventivo', () => {
    const totals = computeQuoteTotals([
      { id: 'a', type: 'textual', amount: '6140' },
      { id: 'b', type: 'textual', amount: '9680', is_optional: true },
    ]);
    expect(totals.total).toBe(6140);
    expect(totals.optionsTotal).toBe(9680);
  });

  it('nessun errore di virgola mobile: 0,10 + 0,20 = 0,30 esatto', () => {
    expect(0.1 + 0.2).not.toBe(0.3); // la trappola di JavaScript
    expect(sum([0.1, 0.2])).toBe(0.3);
    expect(
      totalsWithVat([
        {
          lines: [
            { qty: 1, unit_price: '0.10', vat_rate: 22 },
            { qty: 1, unit_price: '0.20', vat_rate: 22 },
          ],
        },
      ]).total_net,
    ).toBe(0.3);
  });

  it('IVA 22% su 18,25 = 4,02 (regressione audit)', () => {
    expect(vat(18.25, 22)).toBe(4.02);
  });
});
