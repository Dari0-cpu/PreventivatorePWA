// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from './data/db';
import { DataBoundary } from './data/DataBoundary';
import AppShell from './AppShell';

/**
 * Prova di collegamento: il vero AppShell con il nucleo dati, aperto sui Verbali.
 * (Senza Supabase configurato: tutto resta sul dispositivo, come offline.)
 */

beforeEach(() => {
  window.localStorage.clear();
  window.print = vi.fn();
  window.alert = vi.fn();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  cleanup();
  window.history.replaceState(null, '', '/'); // la schermata aperta sta nell'indirizzo
  vi.restoreAllMocks();
  const db = getDb();
  await Promise.all(['verbali_tecnici', 'drafts', 'meta'].map((t) => db.table(t).clear()));
});

const openVerbali = async () => {
  render(
    <DataBoundary>
      <AppShell />
    </DataBoundary>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /Verbali Rapidi/ }));
  await screen.findByRole('button', { name: 'Salva Verbale' });
};

describe('AppShell + Verbali', () => {
  it('apre il modulo, salva su IndexedDB col numero progressivo e lo elenca in archivio', async () => {
    await openVerbali();
    fireEvent.change(screen.getByLabelText(/Committente \/ Cliente Finale/), { target: { value: 'Rossi Mario' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva Verbale' }));
    await screen.findByText('Verbale N° 1 salvato');

    const rows = await getDb().table('verbali_tecnici').toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ verbale_number: '1', tipo: 'prova_gas', committente: { nome: 'Rossi Mario' }, _dirty: 1 });
    expect(rows[0].id).toBeTruthy();
    // niente più scrittura sul vecchio localStorage
    expect(window.localStorage.getItem('crima_verbali_tecnici_v1')).toBeNull();
  });

  it('i verbali già nel vecchio localStorage compaiono in archivio (migrazione)', async () => {
    window.localStorage.setItem(
      'crima_verbali_tecnici_v1',
      JSON.stringify([
        { id: 'old-1', verbale_number: '7', tipo: 'collaudo', date: '2026-02-01', committente: { nome: 'Vecchio Cliente' }, updated_at: '2026-02-01T10:00:00Z' },
      ]),
    );
    await openVerbali();
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Verbali \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio Verbali/ }));
    expect(screen.getByText('Vecchio Cliente')).toBeTruthy();
    expect(screen.getByText(/Collaudo N° 7/)).toBeTruthy();
    // il vecchio archivio resta intatto finché il sync non è confermato
    expect(window.localStorage.getItem('crima_verbali_tecnici_v1')).not.toBeNull();
  });

  it('Stampa: salva, mette il nome del file nel titolo, stampa il documento attivo e ripristina il titolo', async () => {
    await openVerbali();
    document.title = 'PreventivatorePWA';
    fireEvent.change(screen.getByLabelText(/Committente \/ Cliente Finale/), { target: { value: 'Rossi Mario' } });

    let titleAtPrint = '';
    window.print = vi.fn(() => {
      titleAtPrint = document.title;
    });
    fireEvent.click(screen.getByRole('button', { name: /Stampa \/ PDF/ }));
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1), { timeout: 4000 });

    // salvato prima di stampare, quindi il numero è già nel nome del file
    expect(titleAtPrint).toBe('Verbale_Prova_Gas_1_Rossi_Mario');
    expect(await getDb().table('verbali_tecnici').count()).toBe(1);
    // l'area di stampa contiene solo il verbale attivo, già col numero assegnato
    const area = document.querySelector('.print-area');
    expect(area.querySelectorAll('.pk-doc')).toHaveLength(1);
    expect(within(area).getByText('Rossi Mario', { selector: '.pk-value' })).toBeTruthy();
    expect(area.textContent).toContain('N° 1');

    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe('PreventivatorePWA');
  });

  it('la bozza non salvata sopravvive al ricaricamento dell\'app', async () => {
    await openVerbali();
    fireEvent.change(screen.getByLabelText(/Committente \/ Cliente Finale/), { target: { value: 'Bozza Srl' } });
    await waitFor(async () => expect(await getDb().table('drafts').get('verbali_tecnici')).toBeTruthy(), { timeout: 3000 });
    cleanup();

    await openVerbali();
    await screen.findByText('Bozza ripristinata');
    expect(screen.getByLabelText(/Committente \/ Cliente Finale/).value).toBe('Bozza Srl');
  });
});
