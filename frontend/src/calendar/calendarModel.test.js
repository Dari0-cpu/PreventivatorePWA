import { describe, expect, it } from 'vitest';
import { createEmptyEvent } from './calendarModel';

describe('createEmptyEvent', () => {
  it('la data precompilata (promemoria F-Gas) vince sul giorno selezionato', () => {
    expect(createEmptyEvent('2026-12-16', { date: '2027-01-05' }).date).toBe('2027-01-05');
  });

  it('senza data precompilata resta il giorno selezionato', () => {
    expect(createEmptyEvent('2026-12-16', { title: 'x' }).date).toBe('2026-12-16');
  });
});
