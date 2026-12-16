// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import { rceeCompletoLegacy } from './fixtures';
import { createEmptyRcee2, isRcee2Blank } from './model';
import { Rcee2Module } from './Rcee2Module';

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

function App({ db, onPrint = () => {} }) {
  const repository = React.useMemo(
    () => createRepository({ table: 'rcee_tipo2', db, supabase: null, numbering: { field: 'rcee_number' } }),
    [db],
  );
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({
    moduleId: 'rcee_tipo2',
    repository,
    createEmpty: createEmptyRcee2,
    isBlank: isRcee2Blank,
    numberField: 'rcee_number',
    drafts,
  });
  return <Rcee2Module state={state} issuer={{ name: 'CRI.MA.' }} onPrint={onPrint} />;
}

describe('Rcee2Module', () => {
  it('apre dall\'archivio un rapporto vecchio e lo salva senza perdere nulla', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'rcee_tipo2', db, supabase: null, numbering: { field: 'rcee_number' } });
    const legacy = rceeCompletoLegacy();
    await repo.save(legacy);
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 2 \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 2/ }));
    fireEvent.click(screen.getByText('Neri Luca'));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 2').value).toBe('12'));
    fireEvent.change(screen.getByLabelText('Indirizzo impianto'), { target: { value: 'Via Nuova' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva RCEE 2' }));
    await screen.findByText('RCEE Tipo 2 salvato');

    const [saved] = await repo.list();
    const business = (doc) => Object.fromEntries(Object.entries(doc).filter(([k]) => !k.startsWith('_') && k !== 'updated_at'));
    expect(business(saved)).toEqual(business({ ...legacy, ubicazione: { ...legacy.ubicazione, indirizzo: 'Via Nuova' } }));
  });

  it('numero al primo salvataggio, "Svuota misure", anteprima e stampa', async () => {
    const onPrint = vi.fn();
    render(<App db={freshDb()} onPrint={onPrint} />);
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Condominio Aurora' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva RCEE 2' }));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 2').value).toBe('1'));
    fireEvent.click(screen.getByRole('button', { name: 'Svuota misure' }));
    await screen.findByText('Misure svuotate: compila in loco');
    fireEvent.click(screen.getByRole('button', { name: /4\. Anteprima/ }));
    const frame = document.querySelector('.doc-frame');
    expect(within(frame).getByText('Rapporto di controllo di efficienza energetica Tipo 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Stampa \/ PDF RCEE 2/ }));
    expect(onPrint).toHaveBeenCalledTimes(1);
  });
});
