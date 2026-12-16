import { describe, expect, it } from 'vitest';
import { lineTotal, parseAmount, round2, sum, vat } from './money';

describe('parseAmount', () => {
  it.each([
    ['1.250', 1250],
    ['1.250,50', 1250.5],
    ['€ 50', 50],
    ['1.250.000', 1250000],
    ['1.250.000,75', 1250000.75],
    ['280,50', 280.5],
    ['280.50', 280.5],
    ['2.5', 2.5],
    ['0.250', 0.25],
    ['1,234.56', 1234.56],
    ['-12,5', -12.5],
    ['-1.250', -1250],
    ['35 kW', 35],
    ['.5', 0.5],
    [',5', 0.5],
    ['5.', 5],
    ['12-14', 12],
    ['  42  ', 42],
  ])('legge %j come %d', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it.each([[''], ['  '], [null], [undefined], ['abc'], [NaN], [Infinity], [{}]])(
    'restituisce 0 per %j',
    (input) => {
      expect(parseAmount(input)).toBe(0);
    },
  );

  it('lascia passare i numeri finiti', () => {
    expect(parseAmount(1250.5)).toBe(1250.5);
    expect(parseAmount(0)).toBe(0);
  });
});

describe('round2', () => {
  it('arrotonda HALF_UP', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round2(0.125)).toBe(0.13);
    expect(round2(1.004)).toBe(1);
  });

  it('arrotonda i negativi lontano da zero (HALF_UP)', () => {
    expect(round2(-1.005)).toBe(-1.01);
  });

  it('gestisce valori non finiti', () => {
    expect(round2(NaN)).toBe(0);
    expect(round2(undefined)).toBe(0);
    expect(round2('abc')).toBe(0);
  });
});

describe('lineTotal', () => {
  it('moltiplica quantità per prezzo senza errori binari', () => {
    expect(lineTotal(3, 0.1)).toBe(0.3);
    expect(lineTotal('2,5', '10,10')).toBe(25.25);
    expect(lineTotal('1.250', 2)).toBe(2500);
  });

  it('arrotonda la riga a 2 decimali', () => {
    expect(lineTotal(3, 1.005)).toBe(3.02);
  });

  it('vale 0 con dati mancanti', () => {
    expect(lineTotal('', '')).toBe(0);
    expect(lineTotal(null, 5)).toBe(0);
  });
});

describe('sum', () => {
  it('somma esatta', () => {
    expect(sum([0.1, 0.2])).toBe(0.3);
    expect(sum([])).toBe(0);
  });

  it('accetta stringhe italiane', () => {
    expect(sum(['1.250,50', '€ 49,50'])).toBe(1300);
  });

  it('ignora valori non numerici', () => {
    expect(sum([10, null, 'x', 5])).toBe(15);
  });
});

describe('vat', () => {
  it('IVA 22% su 18,25 = 4,02', () => {
    expect(vat(18.25, 22)).toBe(4.02);
  });

  it('IVA 0 e tasso non valido', () => {
    expect(vat(100, 0)).toBe(0);
    expect(vat(100, '')).toBe(0);
  });

  it('accetta tasso come stringa', () => {
    expect(vat(100, '22')).toBe(22);
  });
});

describe('formatEuro', () => {
  it('raggruppa sempre le migliaia, anche a 4 cifre', async () => {
    const { formatEuro } = await import('./money');
    expect(formatEuro(1250)).toMatch(/^1\.250,00\s€$/);
    expect(formatEuro('1.250,5')).toMatch(/^1\.250,50\s€$/);
    expect(formatEuro(18.25)).toMatch(/^18,25\s€$/);
    expect(formatEuro('boh')).toMatch(/^0,00\s€$/);
  });
});
