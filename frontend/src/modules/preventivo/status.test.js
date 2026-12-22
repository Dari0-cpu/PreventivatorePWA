import { describe, expect, it } from 'vitest';
import { createEmptyQuote, describeQuote, duplicateQuote, hydrateQuote } from './model';
import { daysBetween, needsFollowUp, quoteStatus, statusDetail, statusPatch, waitingDays } from './status';

const sent = (patch) => ({ status: 'inviato', sent_at: '2026-12-01', reminded_at: '', ...patch });

describe('stato del preventivo', () => {
  it('i preventivi vecchi, senza stato, valgono come bozze', () => {
    expect(quoteStatus({}).id).toBe('bozza');
    expect(quoteStatus({ status: 'boh' }).id).toBe('bozza');
    expect(hydrateQuote({ quote_number: '1', sections: [] }).status).toBe('bozza');
  });

  it('conta i giorni anche a cavallo del cambio dell\'ora', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('', '2026-03-30')).toBeNull();
  });

  it('va sollecitato dopo 7 giorni dall\'ultimo contatto', () => {
    expect(needsFollowUp(sent(), '2026-12-07')).toBe(false);
    expect(needsFollowUp(sent(), '2026-12-08')).toBe(true);
    expect(waitingDays(sent({ reminded_at: '2026-12-07' }), '2026-12-08')).toBe(1);
    expect(needsFollowUp({ ...sent(), status: 'accettato' }, '2026-12-30')).toBe(false);
  });

  it('i passaggi di stato tengono le date coerenti', () => {
    expect(statusPatch({}, 'inviato', '2026-12-10')).toMatchObject({ sent_at: '2026-12-10', outcome_at: '' });
    expect(statusPatch(sent(), 'accettato', '2026-12-12')).toMatchObject({ sent_at: '2026-12-01', outcome_at: '2026-12-12' });
    expect(statusPatch(sent({ outcome_at: '2026-12-12' }), 'bozza')).toEqual({ status: 'bozza', sent_at: '', reminded_at: '', outcome_at: '' });
  });

  it('testo leggibile', () => {
    expect(statusDetail(sent(), '2026-12-11')).toBe('Inviato 10 giorni fa');
    expect(statusDetail(sent({ reminded_at: '2026-12-10' }), '2026-12-11')).toBe('Sollecitato ieri');
    expect(statusDetail({ status: 'accettato', outcome_at: '2026-12-12' })).toBe('Accettato il 12/12/2026');
  });

  it('la copia riparte da bozza', () => {
    const copy = duplicateQuote({ ...createEmptyQuote(), ...sent(), quote_number: '5' });
    expect(copy).toMatchObject({ status: 'bozza', sent_at: '', quote_number: '' });
    expect(describeQuote(copy).badge).toEqual({ label: 'Bozza', tone: 'neutral' });
  });
});
