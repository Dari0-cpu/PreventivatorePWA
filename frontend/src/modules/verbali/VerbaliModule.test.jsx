// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import { createEmptyVerbale, isVerbaleBlank } from './model';
import { provaGasLegacy } from './fixtures';
import { VerbaliModule } from './VerbaliModule';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => window.localStorage.clear());

function App({ db, onPrint = () => {}, libretti = [], dicos = [], isPrinting = false }) {
  const repository = React.useMemo(
    () => createRepository({ table: 'verbali_tecnici', db, supabase: null, numbering: { field: 'verbale_number' } }),
    [db],
  );
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({
    moduleId: 'verbali_tecnici',
    repository,
    createEmpty: createEmptyVerbale,
    isBlank: isVerbaleBlank,
    numberField: 'verbale_number',
    drafts,
  });
  return (
    <VerbaliModule state={state} libretti={libretti} dicos={dicos} issuer={{ name: 'CRI.MA.' }} onPrint={onPrint} isPrinting={isPrinting} />
  );
}

const typeCommittente = (name) =>
  fireEvent.change(screen.getByLabelText(/Committente \/ Cliente Finale/), { target: { value: name } });

describe('VerbaliModule', () => {
  it('compila, salva con il numero progressivo e mostra il verbale in archivio', async () => {
    render(<App db={freshDb()} />);
    typeCommittente('Rossi Mario');
    fireEvent.click(screen.getByRole('button', { name: 'Salva Verbale' }));
    await screen.findByText('Verbale N° 1 salvato');
    expect(screen.getByLabelText('N° Verbale').value).toBe('1');
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Verbali \(1\)/ })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Archivio Verbali/ }));
    expect(screen.getByText('Rossi Mario')).toBeTruthy();
    expect(screen.getByText(/Tenuta Gas N° 1/)).toBeTruthy();
  });

  it('il secondo verbale prende il numero 2 e quello vecchio si riapre dall\'archivio', async () => {
    render(<App db={freshDb()} />);
    typeCommittente('Primo');
    fireEvent.click(screen.getByRole('button', { name: 'Salva Verbale' }));
    await screen.findByText('Verbale N° 1 salvato');

    fireEvent.click(screen.getByRole('button', { name: '+ Nuovo Verbale' }));
    await waitFor(() => expect(screen.getByLabelText('N° Verbale').value).toBe(''));
    typeCommittente('Secondo');
    fireEvent.click(screen.getByRole('button', { name: 'Salva Verbale' }));
    await screen.findByText('Verbale N° 2 salvato');

    fireEvent.click(screen.getByRole('button', { name: /Archivio Verbali/ }));
    await waitFor(() => expect(document.querySelectorAll('.dico-archive-item')).toHaveLength(2));
    fireEvent.click(screen.getByText('Primo'));
    await waitFor(() => expect(screen.getByLabelText('N° Verbale').value).toBe('1'));
    expect(screen.getByLabelText(/Committente \/ Cliente Finale/).value).toBe('Primo');
  });

  it('la ricerca filtra l\'archivio', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'verbali_tecnici', db, supabase: null, numbering: { field: 'verbale_number' } });
    await repo.save(provaGasLegacy());
    await repo.save({ ...provaGasLegacy(), id: undefined, committente: { nome: 'Bianchi Spa' }, ubicazione: {}, same_ubicazione: true, verbale_number: '' });
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Verbali \(2\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio Verbali/ }));
    fireEvent.change(screen.getByPlaceholderText(/Cerca verbale/), { target: { value: 'bianchi' } });
    expect(screen.queryByText('Rossi Mario')).toBeNull();
    expect(screen.getByText('Bianchi Spa')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Cerca verbale/), { target: { value: 'zzz' } });
    expect(screen.getByText('Nessun verbale salvato in archivio.')).toBeTruthy();
  });

  it('elimina dall\'archivio solo dopo conferma', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'verbali_tecnici', db, supabase: null });
    await repo.save(provaGasLegacy());
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Verbali \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio Verbali/ }));

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: /Elimina verbale/ }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(await repo.list()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /Elimina verbale/ }));
    await waitFor(async () => expect(await repo.list()).toHaveLength(0));
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Verbali \(0\)/ })).toBeTruthy());
  });

  it('riprende la bozza non salvata al riavvio e lo dice', async () => {
    const db = freshDb();
    const drafts = createDrafts({ db });
    await drafts.save('verbali_tecnici', { ...createEmptyVerbale('collaudo'), committente: { nome: 'Bozza Srl' } });
    render(<App db={db} />);
    await screen.findByText('Bozza ripristinata');
    expect(screen.getByLabelText(/Committente \/ Cliente Finale/).value).toBe('Bozza Srl');
    // i dati del tipo "collaudo" sono quelli della bozza
    expect(screen.getByLabelText('Oggetto delle opere realizzate')).toBeTruthy();
  });

  it('segnala le modifiche non salvate', async () => {
    render(<App db={freshDb()} />);
    await waitFor(() => expect(screen.queryByText('Modifiche non salvate')).toBeNull());
    typeCommittente('X');
    expect(screen.getByText('Modifiche non salvate')).toBeTruthy();
  });

  it('importa i dati da un Libretto e da una Di.Co.', async () => {
    const libretti = [{ id: 'l1', libretto_number: '9', committente_nome: 'Verdi Srl', ubicazione: { comune: 'Roma', pdr: '0161' }, responsabile: {}, caldaie: [] }];
    const dicos = [{ id: 'd1', dico_number: '4', client: { name: 'Neri' }, location: {}, relazione_schematica: {} }];
    render(<App db={freshDb()} libretti={libretti} dicos={dicos} />);
    fireEvent.click(screen.getByRole('button', { name: /Importa dati rapidamente/ }));
    fireEvent.change(screen.getByLabelText('Importa da Libretto Impianto'), { target: { value: 'l1' } });
    await screen.findByText('Dati importati dal Libretto N° 9');
    expect(screen.getByLabelText(/Committente \/ Cliente Finale/).value).toBe('Verdi Srl');
    fireEvent.change(screen.getByLabelText('Importa da Di.Co. 37/08'), { target: { value: 'd1' } });
    await screen.findByText('Dati importati dalla Di.Co. N° 4');
    expect(screen.getByLabelText(/Committente \/ Cliente Finale/).value).toBe('Neri');
  });

  it('senza libretti né Di.Co. non mostra il pannello di importazione', () => {
    render(<App db={freshDb()} />);
    expect(screen.queryByRole('button', { name: /Importa dati rapidamente/ })).toBeNull();
  });

  it('anteprima: mostra la stampa dello schema; "Stampa / PDF" chiama onPrint', async () => {
    const onPrint = vi.fn();
    render(<App db={freshDb()} onPrint={onPrint} />);
    typeCommittente('Rossi Mario');
    fireEvent.click(screen.getByRole('button', { name: /2\. Anteprima/ }));
    const frame = document.querySelector('.doc-frame');
    expect(within(frame).getByText('Verbale di prova di tenuta impianto gas')).toBeTruthy();
    expect(within(frame).getAllByText('Rossi Mario').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Stampa \/ PDF/ }));
    expect(onPrint).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /1\. Compila/ }));
    expect(screen.getByLabelText(/Committente \/ Cliente Finale/).value).toBe('Rossi Mario');
  });

  it('durante la stampa il pulsante è disabilitato', () => {
    render(<App db={freshDb()} isPrinting />);
    expect(screen.getByRole('button', { name: 'Preparazione…' }).disabled).toBe(true);
  });
});
