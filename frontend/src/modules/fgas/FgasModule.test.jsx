// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import { schedaCompletaLegacy } from './fixtures';
import { createEmptyFgas, isFgasBlank } from './model';
import { FgasModule } from './FgasModule';

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

function App({ db, onSchedule = () => {}, onPrint = () => {} }) {
  const repository = React.useMemo(() => createRepository({ table: 'schede_fgas', db, supabase: null, numbering: { field: 'scheda_number' } }), [db]);
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({ moduleId: 'schede_fgas', repository, createEmpty: createEmptyFgas, isBlank: isFgasBlank, numberField: 'scheda_number', drafts });
  return <FgasModule state={state} issuer={{}} onPrint={onPrint} onSchedule={onSchedule} />;
}

describe('FgasModule', () => {
  it('archivio vecchio: conta le schede da inviare, riapre e risalva senza perdere nulla', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'schede_fgas', db, supabase: null });
    const legacy = schedaCompletaLegacy();
    await repo.save(legacy);
    const onSchedule = vi.fn();
    render(<App db={db} onSchedule={onSchedule} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio F-Gas \(1\) · 1 da inviare/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio F-Gas/ }));
    fireEvent.click(screen.getByText('Gelati Srl (Bruni Anna)'));
    await waitFor(() => expect(screen.getByLabelText('N° Scheda interna').value).toBe('7'));
    fireEvent.click(screen.getByRole('button', { name: /Alert 30 gg in Calendario/ }));
    expect(onSchedule.mock.calls[0][0].id).toBe(legacy.id);
    fireEvent.click(screen.getByRole('button', { name: 'Salva Scheda' }));
    await screen.findByText('Scheda F-Gas salvata');
    const [saved] = await repo.list();
    const business = (doc) => Object.fromEntries(Object.entries(doc).filter(([k]) => !k.startsWith('_') && k !== 'updated_at'));
    expect(business(saved)).toEqual(business(legacy));
  });

  it('numero al primo salvataggio, anteprima e copia per il portale', async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const onPrint = vi.fn();
    render(<App db={freshDb()} onPrint={onPrint} />);
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Gelati' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva Scheda' }));
    await waitFor(() => expect(screen.getByLabelText('N° Scheda interna').value).toBe('1'));
    fireEvent.click(screen.getByRole('button', { name: 'Copia dati per portale' }));
    await screen.findByText(/Dati copiati/);
    expect(writeText.mock.calls[0][0]).toContain('Gelati');
    fireEvent.click(screen.getByRole('button', { name: /4\. Anteprima/ }));
    expect(within(document.querySelector('.doc-frame')).getByText('Scheda comunicazione Banca Dati F-Gas')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Stampa / PDF' }));
    expect(onPrint).toHaveBeenCalledTimes(1);
  });
});
