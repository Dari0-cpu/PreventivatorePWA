import { describe, expect, it } from 'vitest';
import { parseRaeeNum } from './raeeModel';

describe('parseRaeeNum', () => {
  it('"1.250" kg = 1,25 kg', () => {
    expect(parseRaeeNum('1.250')).toBe(1.25);
    expect(parseRaeeNum('1,250')).toBe(1.25);
  });
  it('i negativi diventano 0', () => {
    expect(parseRaeeNum('-3')).toBe(0);
    expect(parseRaeeNum('')).toBe(0);
  });
});
