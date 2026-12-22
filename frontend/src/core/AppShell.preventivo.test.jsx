// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { preventivoVecchio } from '../modules/preventivo/fixtures';
import AppShell from './AppShell';
import { DataBoundary } from './data/DataBoundary';
import { getDb } from './data/db';

beforeEach(() => {
  window.localStorage.clear();
  window.print = vi.fn();
  window.alert = vi.fn();
  window.confirm = vi.fn(() => true);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  cleanup();
  window.history.replaceState(null, '', '/'); // la schermata aperta sta nell'indirizzo
  vi.restoreAllMocks();
  const db = getDb();
  await Promise.all(['quotes', 'drafts', 'meta'].map((t) => db.table(t).clear()));
});

const openApp = async (navName) => {
  render(
    <DataBoundary>
      <AppShell />
    </DataBoundary>,
  );
  fireEvent.click(await screen.findByRole('button', { name: navName }));
};
const openEditor = async () => {
  await openApp(/^Preventivo nuovo$/);
  await screen.findByRole('button', { name: 'Salva preventivo' }, { timeout: 10000 });
};
const rows = () => getDb().table('quotes').toArray();
const archiveOld = () =>
  window.localStorage.setItem('crima_quotes_archive', JSON.stringify([preventivoVecchio()]));

describe('AppShell + Preventivo', () => {
  it('il numero arriva al primo salvataggio e continua dall\'archivio vecchio', async () => {
    archiveOld();
    await openEditor();
    expect(screen.getByLabelText('Numero preventivo').value).toBe('');
    fireEvent.change(screen.getByLabelText('Nome o ragione sociale'), { target: { value: 'Verdi Srl' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva preventivo' }));
    await screen.findByText('Preventivo N° 21 salvato');

    const saved = (await rows()).find((r) => r.quote_number === '21');
    expect(saved).toMatchObject({ client: { name: 'Verdi Srl' }, _dirty: 1 });
  });

  it('apre un preventivo vecchio dall\'archivio e lo stampa col nome file', async () => {
    archiveOld();
    await openApp(/^Archivio\s*1$/);
    fireEvent.click(await screen.findByText('Preventivo N° 20', {}, { timeout: 4000 }));
    await waitFor(() => expect(screen.getByLabelText('Numero preventivo').value).toBe('20'));

    let titleAtPrint = '';
    window.print = vi.fn(() => {
      titleAtPrint = document.title;
    });
    fireEvent.click(screen.getByRole('button', { name: 'Stampa / Salva PDF' }));
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1), { timeout: 10000 });
    expect(titleAtPrint).toBe('Preventivo_20_Rossi_Mario');
    const area = document.querySelector('.print-area');
    expect(area.querySelectorAll('.pk-doc')).toHaveLength(1);
    expect(area.textContent).toContain('IMPIANTO IDRAULICO');
  });

  it('riprende la bozza del vecchio localStorage', async () => {
    window.localStorage.setItem(
      'pv:draft:v1',
      JSON.stringify({ id: 'b1', quote_number: '33', client: { name: 'Bozza Vecchia' }, sections: [] }),
    );
    await openEditor();
    await screen.findByText('Bozza ripristinata');
    expect(screen.getByLabelText('Nome o ragione sociale').value).toBe('Bozza Vecchia');
  });

  it('duplica: copia con numero nuovo', async () => {
    archiveOld();
    await openEditor();
    fireEvent.click(await screen.findByRole('button', { name: /Archivio preventivi \(1\)/ }));
    fireEvent.click(screen.getByText('Preventivo N° 20'));
    await waitFor(() => expect(screen.getByLabelText('Numero preventivo').value).toBe('20'));
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplica' }));
    await waitFor(() => expect(screen.getByLabelText('Numero preventivo').value).toBe(''));
    fireEvent.click(screen.getByRole('button', { name: 'Salva preventivo' }));
    await screen.findByText('Preventivo N° 21 salvato');
    expect(await rows()).toHaveLength(2);
  });

  it('importa un file .json nell\'archivio', async () => {
    await openEditor();
    const file = new File([JSON.stringify(preventivoVecchio())], 'p.json', { type: 'application/json' });
    fireEvent.change(document.querySelector('input[type="file"][accept=".json"]'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByLabelText('Nome o ragione sociale').value).toBe('Rossi Mario'));
    expect(await rows()).toHaveLength(1);
  });

  it('"Nuovo preventivo" chiede conferma se ci sono modifiche non salvate', async () => {
    await openEditor();
    fireEvent.change(screen.getByLabelText('Nome o ragione sociale'), { target: { value: 'Da non perdere' } });
    window.confirm = vi.fn(() => false);
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo preventivo' }));
    expect(window.confirm).toHaveBeenCalled();
    expect(screen.getByLabelText('Nome o ragione sociale').value).toBe('Da non perdere');
  });
});

describe('AppShell: area di stampa dei moduli caricati a parte', () => {
  it.each([/Libretto Impianto/, /DiCo 37\/08/, /Rapporti Interv/, /Contratti Manut/])('%s ha la sua stampa', async (name) => {
    await openApp(name);
    await waitFor(() => expect(document.querySelector('.print-area').textContent.length).toBeGreaterThan(50), {
      timeout: 4000,
    });
  });
});
