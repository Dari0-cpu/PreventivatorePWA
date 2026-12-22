import { describe, expect, it } from 'vitest';
import { createEmptyQuote, createEmptySection } from './model';
import { buildPriceHistory, filterHistory, htmlToText, insertHistoryLine, insertHistoryWork } from './priceHistory';

const line = (description, unit_price, unit = 'pz') => ({ id: description, code: '', description, unit, quantity: 1, unit_price });
const quote = (date, client, section) => ({ id: date, date, client: { name: client }, sections: [section] });
const quotes = [
  quote('2026-01-10', 'Rossi', { id: 'a', type: 'boq', lines: [line('Split 12000', '700'), line('Staffa', '30')] }),
  quote('2026-11-10', 'Verdi', { id: 'b', type: 'boq', lines: [line('split  12000', '1.250,50'), line('Omaggio', '')] }),
  quote('2026-05-01', 'Bianchi', { id: 'c', type: 'textual', pricing_mode: 'total', title: 'BAGNO', body: '<p>Rifacimento</p><p>bagno</p>', amount: '4000', lines: [] }),
];

describe('voci già usate', () => {
  it('unisce le voci uguali e tiene il prezzo più recente', () => {
    const { lines } = buildPriceHistory(quotes);
    expect(lines.map((l) => [l.description, l.price, l.count])).toEqual([['split  12000', 1250.5, 2], ['Staffa', 30, 1]]);
  });

  it('le sezioni testuali diventano lavorazioni', () => {
    const { works } = buildPriceHistory(quotes);
    expect(works).toHaveLength(1);
    expect(works[0]).toMatchObject({ title: 'BAGNO', text: 'Rifacimento bagno', price: 4000 });
    expect(htmlToText('a&nbsp;&amp;<br>b')).toBe('a & b');
  });

  it('cerca per più parole, anche nel cliente', () => {
    const { lines } = buildPriceHistory(quotes);
    expect(filterHistory(lines, '12000 split')).toHaveLength(1);
    expect(filterHistory(lines, 'verdi')).toHaveLength(1);
    expect(filterHistory(lines, 'caldaia')).toHaveLength(0);
  });

  it('riempie la riga vuota, poi accoda', () => {
    const base = createEmptyQuote();
    const id = base.sections[0].id;
    const item = buildPriceHistory(quotes).lines[0];
    const once = insertHistoryLine(base, id, item);
    expect(once.sections[0].lines).toHaveLength(1);
    expect(once.sections[0].lines[0]).toMatchObject({ unit_price: '1.250,50', unit: 'pz' });
    expect(insertHistoryLine(once, id, item).sections[0].lines).toHaveLength(2);
  });

  it('la lavorazione sostituisce la sezione vuota ma non quella scritta', () => {
    const item = buildPriceHistory(quotes).works[0];
    const once = insertHistoryWork(createEmptyQuote(), item);
    expect(once.sections).toHaveLength(1);
    expect(once.sections[0].id).not.toBe('c');
    expect(insertHistoryWork(once, item).sections).toHaveLength(2);
    const written = { ...createEmptyQuote(), sections: [{ ...createEmptySection('X'), section_notes: 'nota' }] };
    expect(insertHistoryWork(written, item).sections).toHaveLength(2);
  });
});
