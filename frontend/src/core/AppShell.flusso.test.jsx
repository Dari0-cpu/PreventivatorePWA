// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { preventivoVecchio } from '../modules/preventivo/fixtures';
import { todayIso } from '../lib/format';
import AppShell from './AppShell';
import { DataBoundary } from './data/DataBoundary';
import { getDb } from './data/db';

beforeEach(() => {
  window.localStorage.clear();
  window.print = vi.fn();
  window.confirm = vi.fn(() => true);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
  await Promise.all(['quotes', 'drafts', 'meta'].map((t) => getDb().table(t).clear()));
});

const start = (quote) => {
  if (quote) window.localStorage.setItem('crima_quotes_archive', JSON.stringify([quote]));
  render(<DataBoundary><AppShell /></DataBoundary>);
};
const nav = async (name) => fireEvent.click(await screen.findByRole('button', { name }));
const rows = () => getDb().table('quotes').toArray();

describe('ciclo del preventivo', () => {
  it('Invia salva, apre il messaggio e segna "Inviato"', async () => {
    start();
    await nav(/^Preventivo nuovo$/);
    fireEvent.change(await screen.findByLabelText('Nome o ragione sociale'), { target: { value: 'Verdi Srl' } });
    fireEvent.change(screen.getByLabelText('Telefono'), { target: { value: '348 3352372' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia' }));
    const dialog = await screen.findByRole('dialog', { name: 'Invia al cliente' });
    expect(within(dialog).getByRole('link', { name: 'WhatsApp' }).href).toMatch(/^https:\/\/wa\.me\/393483352372\?text=Buongiorno/);
    expect((await rows())[0].status).toBe('bozza');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Già inviato' }));
    await waitFor(async () => expect((await rows())[0]).toMatchObject({ status: 'inviato', sent_at: todayIso() }));
    await waitFor(() => expect(screen.getByLabelText('Stato del preventivo').value).toBe('inviato'));
    expect(screen.queryByText('Modifiche non salvate')).toBeNull();
  });

  it('cambiare stato non salva né perde le modifiche in corso', async () => {
    start(preventivoVecchio());
    await nav(/^Archivio\s*1$/);
    fireEvent.click(await screen.findByText('Preventivo N° 20'));
    const name = await screen.findByLabelText('Nome o ragione sociale');
    fireEvent.change(name, { target: { value: 'Nome in corso' } });
    fireEvent.change(screen.getByLabelText('Stato del preventivo'), { target: { value: 'accettato' } });
    await waitFor(async () => expect((await rows())[0].status).toBe('accettato'));
    expect((await rows())[0].client.name).toBe('Rossi Mario');
    expect(screen.getByLabelText('Nome o ragione sociale').value).toBe('Nome in corso');
    expect(screen.getByText('Modifiche non salvate')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Programma i lavori' })).toHaveLength(1);
  });

  it('archivio: filtri per stato e sollecito', async () => {
    start({ ...preventivoVecchio(), status: 'inviato', sent_at: '2026-01-01' });
    await nav(/^Archivio\s*1$/);
    fireEvent.click(await screen.findByRole('button', { name: 'Bozze 0' }));
    expect(screen.queryByText('Preventivo N° 20')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Da sollecitare 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sollecita' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Già sollecitato' }));
    await waitFor(async () => expect((await rows())[0].reminded_at).toBe(todayIso()));
    await screen.findByRole('button', { name: 'Da sollecitare 0' });
  });

  it('riusa una lavorazione già scritta', async () => {
    start({
      ...preventivoVecchio(),
      sections: [{ id: 's', type: 'textual', pricing_mode: 'total', title: 'BAGNO', body: '<p>Rifacimento bagno</p>', amount: '4000', lines: [] }],
    });
    await nav(/^Preventivo nuovo$/);
    fireEvent.click(await screen.findByRole('button', { name: 'Riusa una lavorazione…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Lavorazioni già usate' });
    fireEvent.click(await within(dialog).findByRole('button', { name: /BAGNO/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText('Importo sezione (€)').value).toBe('4000');
  });
});

describe('navigazione', () => {
  it('il tasto Indietro torna alla schermata precedente', async () => {
    start();
    await nav(/^Toolbox Calcoli$/);
    expect(window.location.hash).toBe('#/toolbox');
    act(() => window.history.back());
    await screen.findByText('In agenda oggi');
    expect(window.location.hash).toBe('#/dashboard');
  });

  it('apre la schermata indicata nell\'indirizzo', async () => {
    window.history.replaceState(null, '', '/#/clienti');
    start();
    await screen.findByLabelText('Cerca cliente');
  });

  it('Ctrl+K trova il cliente e apre la sua scheda', async () => {
    start(preventivoVecchio());
    await screen.findByRole('button', { name: /^Archivio\s*1$/ });
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const input = await screen.findByRole('combobox', { name: /Cerca documenti/ });
    fireEvent.change(input, { target: { value: 'rossi' } });
    expect(screen.getAllByRole('option')[0].textContent).toContain('Rossi Mario');
    fireEvent.keyDown(input, { key: 'Enter' });
    const card = await screen.findByRole('region', { name: 'Rossi Mario' });
    expect(within(card).getByText('Preventivo N° 20')).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: /Cerca documenti/ })).toBeNull();
  });

  it('preferiti e gruppi richiusi restano memorizzati', async () => {
    start();
    fireEvent.click(await screen.findByRole('button', { name: /Scegli i preferiti/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Metti nei preferiti: Clienti' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fine' }));
    expect(within(screen.getByRole('group', { name: 'Preferiti' })).getByRole('button', { name: /^Clienti/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Impianti/ }));
    expect(screen.queryByRole('button', { name: /RCEE Tipo 1/ })).toBeNull();
    expect(JSON.parse(window.localStorage.getItem('crima_nav_closed'))).toEqual(['impianti']);
  });
});
