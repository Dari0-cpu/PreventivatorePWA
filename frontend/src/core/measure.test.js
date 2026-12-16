import { describe, expect, it } from 'vitest';
import { parseMeasure } from './measure';

describe('parseMeasure', () => {
  it.each([
    ['1.250', 1.25],
    ['1,250', 1.25],
    ['1,5', 1.5],
    ['1.5', 1.5],
    ['35', 35],
    ['35 kW', 35],
    ['12,5 kg', 12.5],
    ['0,750', 0.75],
    ['1.250,5', 1250.5],
    ['1,250.5', 1250.5],
    ['-2,5', -2.5],
    ['.5', 0.5],
    [',5', 0.5],
    ['5.', 5],
    ['  3,2  ', 3.2],
  ])('legge %j come %d', (input, expected) => {
    expect(parseMeasure(input)).toBe(expected);
  });

  it.each([[''], [null], [undefined], ['abc'], [NaN], [Infinity], [{}]])(
    'restituisce 0 per %j',
    (input) => {
      expect(parseMeasure(input)).toBe(0);
    },
  );

  it('lascia passare i numeri finiti', () => {
    expect(parseMeasure(1.25)).toBe(1.25);
  });
});
