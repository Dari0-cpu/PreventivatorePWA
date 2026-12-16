// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import { rceeCompletoLegacy, rceeDaCompilareLegacy } from './fixtures';
import { createEmptyRcee1, isRcee1Blank } from './model';
import { Rcee1Module } from './Rcee1Module';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => window.localStorage.clear());

function App({ db, onPrint = () => {}, isPrinting = false }) {
  const repository = React.useMemo(
    () => createRepository({ table: 'rcee_tipo1', db, supabase: null, numbering: { field: 'rcee_number' } }),
    [db],
  );
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({
    moduleId: 'rcee_tipo1',
    repository,
    createEmpty: createEmptyRcee1,
    isBlank: isRcee1Blank,
    numberField: 'rcee_number',
    drafts,
  });
  return <Rcee1Module state={state} issuer={{ name: 'CRI.MA.' }} onPrint={onPrint} isPrinting={isPrinting} />;
}

const typeIndirizzo = (value) => fireEvent.change(screen.getByLabelText('Indirizzo impianto'), { target: { value } });
const typeResponsabile = (value) => fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value } });

describe('Rcee1Module', () => {
  it('compila, salva con il numero progressivo e mostra il rapporto in archivio', async () => {
    render(<App db={freshDb()} />);
    typeResponsabile('Condominio Aurora');
    typeIndirizzo('Via Roma');
    fireEvent.click(screen.getByRole('button', { name: 'Salva RCEE 1' }));
    await screen.findByText('RCEE Tipo 1 salvato');
    expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe('1');
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 1 \(1\)/ })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 1/ }));
    expect(screen.getByText('Condominio Aurora')).toBeTruthy();
    expect(screen.getByText(/RCEE Tipo 1 N° 1/)).toBeTruthy();
  });

  it('il secondo rapporto prende il numero 2 e il vecchio si riapre dall\'archivio', async () => {
    render(<App db={freshDb()} />);
    typeResponsabile('Primo');
    fireEvent.click(screen.getByRole('button', { name: 'Salva RCEE 1' }));
    await screen.findByText('RCEE Tipo 1 salvato');

    fireEvent.click(screen.getByRole('button', { name: '+ Nuovo RCEE Tipo 1' }));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe(''));
    typeResponsabile('Secondo');
    fireEvent.click(screen.getByRole('button', { name: 'Salva RCEE 1' }));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe('2'));

    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 1/ }));
    await waitFor(() => expect(document.querySelectorAll('.dico-archive-item')).toHaveLength(2));
    fireEvent.click(screen.getByText('Primo'));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe('1'));
    expect(screen.getByLabelText(/Ragione Sociale \/ Cliente/).value).toBe('Primo');
  });

  it('apre dall\'archivio un rapporto vecchio e lo salva senza perdere nulla', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'rcee_tipo1', db, supabase: null, numbering: { field: 'rcee_number' } });
    const legacy = rceeCompletoLegacy();
    await repo.save(legacy);
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 1 \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 1/ }));
    fireEvent.click(screen.getByText('Rossi Mario'));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe('8'));

    fireEvent.change(screen.getByLabelText('Indirizzo impianto'), { target: { value: 'Via delle Rose Nuove' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva RCEE 1' }));
    await screen.findByText('RCEE Tipo 1 salvato');

    const [saved] = await repo.list();
    expect(saved.rcee_number).toBe('8');
    expect(saved.ubicazione.indirizzo).toBe('Via delle Rose Nuove');
    // a parte l'indirizzo modificato e i campi di sistema (_dirty, updated_at...), il resto è identico
    const business = (doc) => Object.fromEntries(Object.entries(doc).filter(([key]) => !key.startsWith('_') && key !== 'updated_at'));
    expect(business(saved)).toEqual(
      business({ ...legacy, ubicazione: { ...legacy.ubicazione, indirizzo: 'Via delle Rose Nuove' } }),
    );
    expect(saved.gruppi_termici).toEqual(legacy.gruppi_termici);
  });

  it('la ricerca filtra l\'archivio', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'rcee_tipo1', db, supabase: null, numbering: { field: 'rcee_number' } });
    await repo.save(rceeCompletoLegacy());
    await repo.save(rceeDaCompilareLegacy());
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 1 \(2\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 1/ }));
    fireEvent.change(screen.getByPlaceholderText(/Cerca RCEE Tipo 1/), { target: { value: 'aurora' } });
    expect(screen.queryByText('Rossi Mario')).toBeNull();
    expect(screen.getByText('Condominio Aurora')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Cerca RCEE Tipo 1/), { target: { value: 'zzz' } });
    expect(screen.getByText('Nessun RCEE Tipo 1 salvato in archivio.')).toBeTruthy();
  });

  it('elimina dall\'archivio solo dopo conferma', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'rcee_tipo1', db, supabase: null });
    await repo.save(rceeCompletoLegacy());
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 1 \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 1/ }));

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: /Elimina RCEE Tipo 1/ }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(await repo.list()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /Elimina RCEE Tipo 1/ }));
    await waitFor(async () => expect(await repo.list()).toHaveLength(0));
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 1 \(0\)/ })).toBeTruthy());
  });

  it('riprende la bozza non salvata al riavvio e lo dice', async () => {
    const db = freshDb();
    const drafts = createDrafts({ db });
    await drafts.save('rcee_tipo1', { ...createEmptyRcee1(), responsabile: { ...createEmptyRcee1().responsabile, ragione_sociale: 'Bozza Srl' } });
    render(<App db={db} />);
    await screen.findByText('Bozza ripristinata');
    expect(screen.getByLabelText(/Ragione Sociale \/ Cliente/).value).toBe('Bozza Srl');
  });

  it('segnala le modifiche non salvate', async () => {
    render(<App db={freshDb()} />);
    await waitFor(() => expect(screen.queryByText('Modifiche non salvate')).toBeNull());
    typeIndirizzo('X');
    expect(screen.getByText('Modifiche non salvate')).toBeTruthy();
  });

  it('"Svuota misure" lascia gli spazi da compilare a penna e conserva i dati di targa', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'rcee_tipo1', db, supabase: null });
    await repo.save(rceeCompletoLegacy());
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RCEE Tipo 1 \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RCEE Tipo 1/ }));
    fireEvent.click(screen.getByText('Rossi Mario'));
    await waitFor(() => expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe('8'));

    fireEvent.click(screen.getByRole('button', { name: 'Svuota misure' }));
    await screen.findByText('Misure svuotate: compila in loco');
    fireEvent.click(screen.getByRole('tab', { name: '3. Sez. E–F (Fumi & Esito)' }));
    expect(screen.getAllByLabelText('CO fumi secchi (ppm)')[0].value).toBe('');
    expect(screen.getAllByLabelText('Fabbricante')[0].value).toBe('Vaillant');
    expect(screen.getByLabelText('Data controllo (vuota = ____)').value).toBe('');
  });

  it('anteprima: mostra la stampa dello schema; "Stampa / PDF" chiama onPrint', async () => {
    const onPrint = vi.fn();
    render(<App db={freshDb()} onPrint={onPrint} />);
    typeResponsabile('Condominio Aurora');
    fireEvent.click(screen.getByRole('button', { name: /4\. Anteprima/ }));
    const frame = document.querySelector('.doc-frame');
    expect(within(frame).getByText('Rapporto di controllo di efficienza energetica Tipo 1')).toBeTruthy();
    expect(within(frame).getAllByText('Condominio Aurora').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Stampa \/ PDF RCEE 1/ }));
    expect(onPrint).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Compila rapporto/ }));
    expect(screen.getByLabelText(/Ragione Sociale \/ Cliente/).value).toBe('Condominio Aurora');
  });

  it('durante la stampa il pulsante è disabilitato', () => {
    render(<App db={freshDb()} isPrinting />);
    expect(screen.getByRole('button', { name: 'Preparazione…' }).disabled).toBe(true);
  });
});
