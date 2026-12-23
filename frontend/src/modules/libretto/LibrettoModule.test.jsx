// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import LibrettoModule from './LibrettoModule';
import { applyClientToLibretto, createEmptyLibretto, isLibrettoBlank, librettoToRow } from './model';
import { withNormalizedLibretti } from './repository';
import { applyQualifica, listRules } from './schema';

afterEach(cleanup);

/** Libretto come lo salvava il vecchio modulo, senza accumuli né opzioni copertina. */
const legacy = () => ({
  id: 'lib_old1',
  libretto_number: '9',
  date: '2026-01-15',
  committente_nome: 'Bianchi Luca',
  responsabile: { cognome: 'Bianchi', nome: 'Luca' },
  ubicazione: { indirizzo: 'Via Verdi', comune: 'Tivoli' },
  macchine_frigo: [{ id: 'gf_1', sigla: 'GF 1', fabbricante: 'Daikin', matricola: 'ABC' }],
});

function App({ db, ...props }) {
  const repository = React.useMemo(
    () => withNormalizedLibretti(createRepository({ table: 'libretti_impianto', db, supabase: null, numbering: { field: 'libretto_number' } })),
    [db],
  );
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({
    moduleId: 'libretti_impianto',
    repository,
    createEmpty: createEmptyLibretto,
    isBlank: isLibrettoBlank,
    numberField: 'libretto_number',
    drafts,
  });
  return <LibrettoModule state={state} issuer={{}} onPrint={() => {}} {...props} />;
}

/** Analisi AI finta, che risponde solo quando lo decide il test. */
function fakeAi() {
  let answer;
  return {
    services: {
      compress: async (file) => ({ id: file.name, name: file.name, previewUrl: 'data:,', base64: 'x', status: 'pending' }),
      analyze: vi.fn(() => new Promise((resolve) => (answer = resolve))),
    },
    answer: (data) => answer(data),
  };
}

async function startAnalysis(ai) {
  fireEvent.click(screen.getByRole('tab', { name: '2. Foto Targhette AI' }));
  fireEvent.change(screen.getByTestId('nameplate-input'), { target: { files: [new File(['x'], 'targa.jpg')] } });
  fireEvent.click(await screen.findByRole('button', { name: /Analizza \(1\)/ }));
  await waitFor(() => expect(ai.services.analyze).toHaveBeenCalled());
}

async function openLegacy() {
  await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Libretti \(1\)/ })).toBeTruthy());
  fireEvent.click(screen.getByRole('button', { name: /Archivio Libretti/ }));
  fireEvent.click(screen.getByText('Bianchi Luca'));
}

const seeded = async () => {
  const db = freshDb();
  await createRepository({ table: 'libretti_impianto', db, supabase: null }).save(legacy());
  return db;
};

describe('LibrettoModule', () => {
  it('riapre un libretto vecchio e genera documenti dal salvato', async () => {
    const onDico = vi.fn();
    render(<App db={await seeded()} onConvertToDico={onDico} />);
    await openLegacy();
    await waitFor(() => expect(screen.getByLabelText('N° Libretto interno').value).toBe('9'));
    fireEvent.click(screen.getByRole('button', { name: /Trasforma in Di\.Co\./ }));
    await waitFor(() => expect(onDico).toHaveBeenCalledTimes(1));
    expect(onDico.mock.calls[0][0].id).toBe('lib_old1');
    fireEvent.click(screen.getByRole('button', { name: /5\. Anteprima/ }));
    expect(within(document.querySelector('.doc-frame')).getAllByText(/Daikin/).length).toBeGreaterThan(0);
  });

  it('il risultato AI si aggiunge al libretto com’è ora, senza perdere le modifiche fatte nel frattempo', async () => {
    const ai = fakeAi();
    render(<App db={await seeded()} nameplateServices={ai.services} />);
    await openLegacy();
    await startAnalysis(ai);

    fireEvent.click(screen.getByRole('tab', { name: '1. Dati & Responsabile' }));
    fireEvent.change(screen.getByLabelText('Codice Catasto Impianto (Lazio)'), { target: { value: 'LZ-123' } });
    ai.answer({ macchine_frigo: [{ fabbricante: 'Mitsubishi', matricola: 'XYZ' }] });

    fireEvent.click(screen.getByRole('tab', { name: '3. Macchine & Schede' }));
    await waitFor(() => expect(screen.getByDisplayValue('Mitsubishi')).toBeTruthy());
    fireEvent.click(screen.getByRole('tab', { name: '1. Dati & Responsabile' }));
    expect(screen.getByLabelText('Codice Catasto Impianto (Lazio)').value).toBe('LZ-123');
  });

  it('se nel frattempo si apre un libretto nuovo il risultato non ci finisce dentro', async () => {
    const ai = fakeAi();
    render(<App db={await seeded()} nameplateServices={ai.services} />);
    await openLegacy();
    await startAnalysis(ai);

    await new Promise((resolve) => setTimeout(resolve, 5));
    fireEvent.click(screen.getByRole('button', { name: '+ Nuovo Libretto' }));
    ai.answer({ macchine_frigo: [{ fabbricante: 'Mitsubishi', matricola: 'XYZ' }] });

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('un altro libretto'));
    fireEvent.click(screen.getByRole('tab', { name: '3. Macchine & Schede' }));
    expect(screen.queryByDisplayValue('Mitsubishi')).toBeNull();
  });
});

describe('regole del libretto', () => {
  it('rubrica: una società compila la ragione sociale', () => {
    const doc = applyClientToLibretto(createEmptyLibretto(), { name: 'Alfa S.r.l.', city: 'Tivoli' });
    expect(doc.responsabile).toMatchObject({ ragione_sociale: 'Alfa S.r.l.', cognome: '', comune: 'Tivoli' });
  });

  it('Terzo Responsabile compila e poi svuota i dati CRI.MA.', () => {
    const base = createEmptyLibretto();
    const terzo = applyQualifica({ ...base, responsabile: { qualifica: 'terzo_responsabile' } }, base);
    expect(terzo.responsabile.cognome).toBe('Pimpini');
    const back = applyQualifica({ ...terzo, responsabile: { ...terzo.responsabile, qualifica: 'occupante' } }, terzo);
    expect(back.responsabile.cognome).toBe('');
  });

  it('togliendo una riga le sigle automatiche si rinumerano', () => {
    const prev = { g: [{ id: 'a', sigla: 'GF 1' }, { id: 'b', sigla: 'GF 2' }, { id: 'c', sigla: 'Tetto' }] };
    const next = listRules('g', () => ({}), 'GF')({ g: [prev.g[1], prev.g[2]] }, prev);
    expect(next.g.map((r) => r.sigla)).toEqual(['GF 1', 'Tetto']);
  });

  it('scrive sul cloud le stesse colonne di prima', () => {
    expect(librettoToRow(legacy())).toEqual({
      libretto_number: '9',
      codice_catasto: '',
      libretto_date: '2026-01-15',
      client_name: 'Bianchi Luca',
      location: 'Via Verdi, Tivoli',
    });
  });
});
