// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from './data/db';
import { DataBoundary } from './data/DataBoundary';
import { rceeCompletoLegacy } from '../modules/rcee2/fixtures';
import AppShell from './AppShell';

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
  await Promise.all(['rcee_tipo2', 'drafts', 'meta'].map((t) => db.table(t).clear()));
});

describe('AppShell + RCEE Tipo 2', () => {
  it('migra il vecchio archivio, lo apre, salva e stampa col nome file', async () => {
    window.localStorage.setItem('crima_rcee_tipo2_archive_v1', JSON.stringify([rceeCompletoLegacy()]));
    render(
      <DataBoundary>
        <AppShell />
      </DataBoundary>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /RCEE Tipo 2/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 2 \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 2/ }));
    fireEvent.click(screen.getByText('Neri Luca'));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 2').value).toBe('12'));

    let titleAtPrint = '';
    window.print = vi.fn(() => {
      titleAtPrint = document.title;
    });
    fireEvent.click(screen.getByRole('button', { name: /Stampa \/ PDF RCEE 2/ }));
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1), { timeout: 4000 });
    expect(titleAtPrint).toBe('RCEE_Tipo2_12_Neri');
    expect(document.querySelector('.print-area').textContent).toContain('Daikin');
  });
});
