// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from './data/db';
import { DataBoundary } from './data/DataBoundary';
import { rceeCompletoLegacy } from '../modules/rcee1/fixtures';
import AppShell from './AppShell';

/**
 * Prova di collegamento: il vero AppShell con il nucleo dati, aperto su RCEE Tipo 1.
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
  await Promise.all(['rcee_tipo1', 'verbali_tecnici', 'drafts', 'meta'].map((t) => db.table(t).clear()));
});

const openRcee1 = async () => {
  render(
    <DataBoundary>
      <AppShell />
    </DataBoundary>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /RCEE Tipo 1/ }));
  await screen.findByRole('button', { name: 'Salva RCEE 1' });
};

describe('AppShell + RCEE Tipo 1', () => {
  it('salva su IndexedDB col numero progressivo, senza più scrivere nel vecchio localStorage', async () => {
    await openRcee1();
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Condominio Aurora' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva RCEE 1' }));
    await screen.findByText('RCEE Tipo 1 salvato', {}, { timeout: 4000 });

    const rows = await getDb().table('rcee_tipo1').toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ rcee_number: '1', responsabile: { ragione_sociale: 'Condominio Aurora' }, _dirty: 1 });
    expect(rows[0].id).toBeTruthy();
    expect(window.localStorage.getItem('crima_rcee_tipo1_archive_v1')).toBeNull();
  });

  it('i rapporti già nel vecchio localStorage compaiono in archivio e si aprono completi (migrazione)', async () => {
    const legacy = rceeCompletoLegacy();
    window.localStorage.setItem('crima_rcee_tipo1_archive_v1', JSON.stringify([legacy]));
    await openRcee1();
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 1 \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 1/ }));
    expect(screen.getByText('Rossi Mario')).toBeTruthy();
    fireEvent.click(screen.getByText('Rossi Mario'));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe('8'));

    // anteprima = stampa dello schema con tutti i dati del rapporto vecchio
    fireEvent.click(screen.getByRole('button', { name: /5\. Anteprima/ }));
    const frame = document.querySelector('.doc-frame');
    expect(frame.textContent).toContain('Vaillant');
    expect(frame.textContent).toContain('97,2 %');
    // il vecchio archivio resta intatto finché il sync non è confermato
    expect(window.localStorage.getItem('crima_rcee_tipo1_archive_v1')).not.toBeNull();
    expect((await getDb().table('rcee_tipo1').toArray())[0].gruppi_termici).toEqual(legacy.gruppi_termici);
  });

  it('Stampa: salva, mette il nome del file nel titolo e stampa il documento attivo', async () => {
    await openRcee1();
    document.title = 'PreventivatorePWA';
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Condominio Aurora' } });

    let titleAtPrint = '';
    window.print = vi.fn(() => {
      titleAtPrint = document.title;
    });
    fireEvent.click(screen.getByRole('button', { name: /Stampa \/ PDF RCEE 1/ }));
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1), { timeout: 4000 });

    expect(titleAtPrint).toBe('RCEE_Tipo1_1_Condominio_Aurora');
    expect(await getDb().table('rcee_tipo1').count()).toBe(1);
    const area = document.querySelector('.print-area');
    expect(area.querySelectorAll('.pk-doc')).toHaveLength(1);
    expect(within(area).getAllByText('Condominio Aurora').length).toBeGreaterThan(0);
    expect(area.textContent).toContain('N° 1');

    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe('PreventivatorePWA');
  });

  it('la bozza non salvata sopravvive al ricaricamento dell\'app', async () => {
    await openRcee1();
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Bozza Srl' } });
    await waitFor(async () => expect(await getDb().table('drafts').get('rcee_tipo1')).toBeTruthy(), { timeout: 3000 });
    cleanup();
    window.history.replaceState(null, '', '/'); // si riparte dalla dashboard

    await openRcee1();
    await screen.findByText('Bozza ripristinata');
    expect(screen.getByLabelText(/Ragione Sociale \/ Cliente/).value).toBe('Bozza Srl');
  });
});
