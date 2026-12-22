import { describe, expect, it } from 'vitest';
import { buildAgenda, dueLabel } from './dashboardModel';

const today = '2026-12-22';

describe('da fare oggi', () => {
  it('divide gli impegni di oggi da quelli rimasti aperti', () => {
    const { todayEvents, tasks } = buildAgenda({
      events: [
        { id: 'b', date: today, time: '15:00', title: 'B' },
        { id: 'a', date: today, time: '09:00', title: 'A' },
        { id: 'fatto', date: today, done: true },
        { id: 'ieri', date: '2026-12-21', title: 'Ieri' },
        { id: 'antico', date: '2025-01-01', title: 'Antico' },
        { id: 'domani', date: '2026-12-23' },
      ],
    }, today);
    expect(todayEvents.map((e) => e.id)).toEqual(['a', 'b']);
    expect(tasks.map((t) => t.id)).toEqual(['event:ieri']);
  });

  it('preventivi da sollecitare e contratti vicini, dal più urgente', () => {
    const { tasks } = buildAgenda({
      quotes: [
        { id: 'q1', quote_number: '7', status: 'inviato', sent_at: '2026-12-10', client: { name: 'Rossi' } },
        { id: 'q2', status: 'inviato', sent_at: '2026-12-20' },
      ],
      contratti: [
        { id: 'c1', data_scadenza: '2027-01-10', prossimo_controllo: '2026-12-20', committente: { ragione_sociale: 'Alfa' } },
        { id: 'c2', data_scadenza: '2027-09-01', prossimo_controllo: '2027-09-02' },
      ],
    }, today);
    expect(tasks.map((t) => t.id)).toEqual(['contratti:c1', 'quote:q1']);
    expect(tasks[0]).toMatchObject({ title: 'Controllo programmato', sub: 'Alfa · da 2 giorni' });
    expect(tasks[1].sub).toBe('Rossi · Nessuna risposta da 12 giorni');
  });

  it('scadenze a parole', () => expect([0, 1, 5, -1, -4].map(dueLabel)).toEqual(['oggi', 'domani', 'tra 5 giorni', 'da ieri', 'da 4 giorni']));
});
