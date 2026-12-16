import { describe, expect, it } from 'vitest';
import { createFakeSupabase } from './data/testing/fakeSupabase';
import {
  findDuplicateNumbers,
  formatNumber,
  maxNumber,
  nextLocalNumber,
  nextNumber,
  parseNumber,
  parseWithFormat,
} from './numbering';

const recs = (...numbers) => numbers.map((n, i) => ({ id: `r${i}`, num: n }));

describe('parseNumber / formatNumber', () => {
  it('legge zeri iniziali e suffisso', () => {
    expect(parseNumber('009A')).toEqual({ n: 9, width: 3, suffix: 'A' });
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });

  it('compila un formato con padding e anno', () => {
    expect(formatNumber('{n:3}/{yyyy}', 7, 2026)).toBe('007/2026');
    expect(formatNumber('{n}', 12, 2026)).toBe('12');
    expect(formatNumber('RCEE-{yy}-{n:4}', 5, 2026)).toBe('RCEE-26-0005');
  });

  it('legge un numero secondo il formato', () => {
    expect(parseWithFormat('{n:3}/{yyyy}', '007/2026')).toEqual({ n: 7, year: 2026 });
    expect(parseWithFormat('{n:3}/{yyyy}', '7')).toBeNull();
  });
});

describe('nextLocalNumber', () => {
  it('parte da 1 senza documenti', () => {
    expect(nextLocalNumber([], 'num')).toBe('1');
  });

  it('massimo + 1, conservando zeri e suffisso come il vecchio codice', () => {
    expect(nextLocalNumber(recs('1', '009A', '4'), 'num')).toBe('010A');
    expect(nextLocalNumber(recs('007'), 'num')).toBe('008');
  });

  it('ignora i numeri non numerici e i vuoti', () => {
    expect(nextLocalNumber(recs('', 'x', '3'), 'num')).toBe('4');
  });

  it('conta anche i cancellati (un numero non si riusa)', () => {
    const list = [{ id: 'a', num: '5', _deleted: 1 }, { id: 'b', num: '2' }];
    expect(nextLocalNumber(list, 'num')).toBe('6');
  });

  it('con formato e anno: riparte da 1 ogni anno', () => {
    const list = recs('012/2025', '003/2026');
    expect(nextLocalNumber(list, 'num', { format: '{n:3}/{yyyy}', year: 2026 })).toBe('004/2026');
    expect(nextLocalNumber(list, 'num', { format: '{n:3}/{yyyy}', year: 2027 })).toBe('001/2027');
  });
});

describe('maxNumber', () => {
  it('restituisce il testo del massimo', () => {
    expect(maxNumber(recs('2', '10', '9'), 'num')).toEqual({ n: 10, sample: '10' });
  });
});

describe('findDuplicateNumbers', () => {
  it('trova i doppioni tra i documenti attivi', () => {
    const list = [
      { id: 'a', num: '5' },
      { id: 'b', num: '5' },
      { id: 'c', num: '6' },
      { id: 'd', num: '6', _deleted: 1 },
    ];
    expect(findDuplicateNumbers(list, 'num')).toEqual([{ number: '5', ids: ['a', 'b'] }]);
  });
});

describe('nextNumber', () => {
  it('online usa il contatore del server partendo dal massimo locale', async () => {
    const supabase = createFakeSupabase();
    const first = await nextNumber({ supabase, series: 'quotes', records: recs('007'), field: 'num' });
    expect(first).toEqual({ number: '008', source: 'server' });
    // il secondo dispositivo, con 0 documenti locali, non riparte da capo
    const second = await nextNumber({ supabase, series: 'quotes', records: [], field: 'num' });
    expect(second.number).toBe('9');
  });

  it('con formato e anno usa un contatore per anno', async () => {
    const supabase = createFakeSupabase();
    const args = { supabase, series: 'rcee', records: [], field: 'num', format: '{n:3}/{yyyy}' };
    expect((await nextNumber({ ...args, year: 2026 })).number).toBe('001/2026');
    expect((await nextNumber({ ...args, year: 2026 })).number).toBe('002/2026');
    expect((await nextNumber({ ...args, year: 2027 })).number).toBe('001/2027');
  });

  it('offline (nessun client) usa massimo locale + 1', async () => {
    const result = await nextNumber({ supabase: null, series: 'quotes', records: recs('3'), field: 'num' });
    expect(result).toEqual({ number: '4', source: 'local' });
  });

  it('se il server non risponde ripiega sul locale', async () => {
    const supabase = createFakeSupabase();
    supabase.__state.offline = true;
    const result = await nextNumber({ supabase, series: 'quotes', records: recs('3'), field: 'num' });
    expect(result).toEqual({ number: '4', source: 'local' });
  });
});
