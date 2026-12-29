// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createCalendario, openCalendario, primoGiornoUtile, problemaData } from './calendario';
import { CalendarioPrint } from './calendarioPrint';
import { calendarioSchema } from './calendarioSchema';
import { createEmptyContratto } from './model';

afterEach(cleanup);

const voce = (titolo, visite, extra = {}) => ({ titolo, interventi_anno: visite, impianti_label: 'N. 20 condizionatori', cadenza_label: 'Bimestrale', operazioni_testo: 'Filtri aria\nPulizia scocca\nRCEE', ...extra });
const contratto = () => ({
  ...createEmptyContratto('completo'),
  contratto_number: '1',
  date: '2026-12-15',
  data_inizio: '2027-01-01',
  modalita_corrispettivo: 'tabella',
  voci_servizio: [voce('Manutenzione ordinaria', 5), voce('Manutenzione straordinaria', 1), voce('Impianti idrici e irrigazione', 2)],
});
const campo = (id) => calendarioSchema.sections.flatMap((s) => s.fields).find((f) => f.id === id);

describe('date del calendario', () => {
  it('riconosce i giorni da evitare', () => {
    expect(problemaData('2027-03-29')).toBe('festività'); // Lunedì dell'Angelo
    expect(problemaData('2027-06-02')).toBe('festività');
    expect(problemaData('2027-05-15')).toBe('fine settimana');
    expect(problemaData('2027-08-11')).toBe('agosto');
    expect(problemaData('2027-12-22')).toBe('periodo natalizio');
    expect(problemaData('2026-06-01')).toBe('ponte'); // lunedì, 2 giugno di martedì
    expect(problemaData('')).toBe('data mancante');
    expect(problemaData('2027-01-20')).toBe('');
  });

  it('salta al primo giorno utile, anche oltre agosto', () => {
    expect(primoGiornoUtile('2027-01-14', 3)).toBe('2027-01-20');
    expect(primoGiornoUtile('2027-07-29', 3)).toBe('2027-09-01');
  });
});

describe('calendario dal contratto', () => {
  it('una riga per visita, in ordine, senza doppioni, coi numeri di articolo del contratto', () => {
    const cal = createCalendario(contratto());
    expect(cal.anno).toBe(2027);
    expect(cal.visite).toHaveLength(8);
    expect(cal.totale_visite).toBe('8 visite complessive (5 ord. + 1 straord. + 2 idrico/irrig.)');
    const date = cal.visite.map((v) => v.data);
    expect(new Set(date).size).toBe(8);
    expect(date).toEqual([...date].sort());
    expect(date.every((d) => problemaData(d) === '' && new Date(`${d}T12:00`).getDay() === 3)).toBe(true);
    expect(cal.visite[0]).toMatchObject({ data: '2027-01-20', descrizione: 'Filtri aria, pulizia scocca, RCEE', riferimento: 'Art. 4.A (1 di 5)\nBimestrale' });
    expect(cal.note_titolo).toContain('Artt. 4, 7 e 10 del Contratto');
    expect(cal.note).toContain('(Art. 7)');
  });

  it('cambio anno: date nuove ancora valide; nota cambiata a mano intoccata', () => {
    const cal = createCalendario(contratto());
    const next = campo('giorno').onChange({ ...cal, anno: 2028, giorno: 5 }, cal);
    expect(next.visite.every((v) => v.data.startsWith('2028') && problemaData(v.data) === '')).toBe(true);
    expect(next.note).toContain('di venerdì lavorativo');
    const mia = { ...cal, note: 'Nota mia' };
    expect(campo('anno').onChange({ ...mia, anno: 2028 }, mia).note).toBe('Nota mia');
  });

  it('contratto senza voci di servizio: visite dalla periodicità', () => {
    expect(createCalendario({ ...createEmptyContratto(), periodicita: 'semestrale' }).visite).toHaveLength(2);
  });

  it('stampa intestazione, righe in ordine, note e riquadri firma', () => {
    const doc = openCalendario(contratto());
    render(<CalendarioPrint doc={{ ...doc, visite: [...doc.visite].reverse(), committente: 'Associazione Prova' }} issuer={{}} />);
    expect(screen.getByText('ALLEGATO OPERATIVO').parentNode.textContent).toContain('Contratto N° 1 del 15/12/2026');
    expect(document.querySelector('.pk-table tbody tr').textContent).toContain('Mercoledì 20/01/2027');
    expect(document.querySelectorAll('.pk-table tbody tr')).toHaveLength(8);
    expect(document.querySelectorAll('.cal-note li')).toHaveLength(3);
    expect(document.querySelectorAll('[data-sign-box]')).toHaveLength(2);
    expect(screen.getAllByText('Associazione Prova')).toHaveLength(2);
  });
});
