// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import DicoModule from './DicoModule';
import { createEmptyDico, dicoToRow, isDicoBlank } from './model';
import { withDicoRules } from './repository';
import { syncFromCad } from './schema';

afterEach(cleanup);

const PIXEL = 'data:image/png;base64,iVBORw0KGgo=';

/** DiCo come la salvava il vecchio modulo, con meno campi e foto in base64. */
const legacy = () => ({
  id: 'dico_old1',
  dico_number: '4',
  date: '2026-02-01',
  client: { name: 'Verdi Anna', city: 'Tivoli' },
  location: { address: 'Via Roma', city: 'Tivoli' },
  letters: ['c'],
  materials: [{ id: 'mat_1', code: 'P1', description: 'Caldaia murale', qty: '1' }],
  attachments: { relazione_materiali: true, relazione_fotografica: true },
  photos: [{ id: 'ph_1', src: PIXEL, caption: 'Centrale' }],
});

function App({ db }) {
  const repository = React.useMemo(
    () => withDicoRules(createRepository({ table: 'dico_documents', db, supabase: null, numbering: { field: 'dico_number' } })),
    [db],
  );
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({
    moduleId: 'dico_documents',
    repository,
    createEmpty: createEmptyDico,
    isBlank: isDicoBlank,
    numberField: 'dico_number',
    drafts,
  });
  return <DicoModule state={state} issuer={{}} onPrint={() => {}} />;
}

describe('DicoModule', () => {
  it('riapre una DiCo vecchia con materiali e foto', async () => {
    const db = freshDb();
    await createRepository({ table: 'dico_documents', db, supabase: null }).save(legacy());
    render(<App db={db} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio DiCo \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio DiCo/ }));
    fireEvent.click(screen.getByText('Verdi Anna'));
    await waitFor(() => expect(screen.getByLabelText('Protocollo / N° DiCo').value).toBe('4'));
    fireEvent.click(screen.getByRole('button', { name: /6\. Anteprima/ }));
    const preview = within(document.querySelector('.doc-frame'));
    expect(preview.getByText('Caldaia murale')).toBeTruthy();
    expect(preview.getByAltText('Centrale').getAttribute('src')).toBe(PIXEL);
  });

  it('un modello pronto compila la DiCo e il numero arriva al salvataggio', async () => {
    render(<App db={freshDb()} />);
    fireEvent.click(screen.getByRole('button', { name: /Modelli pronti/ }));
    fireEvent.click(screen.getByText('Caldaia a Condensazione + Impianto Termico & Gas'));
    await waitFor(() =>
      expect(screen.getByLabelText('Descrizione schematica dell’impianto').value).toContain('caldaia murale'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Salva DiCo' }));
    await waitFor(() => expect(screen.getByLabelText('Protocollo / N° DiCo').value).toBe('1'));
  });

  it('importa i materiali dal CAD senza perdere le righe a mano, e scrive le colonne di prima', () => {
    const doc = {
      ...legacy(),
      drawing: { elements: [{ id: 's1', kind: 'symbol', symbolType: 'caldaia', code: 'P9' }] },
    };
    const synced = syncFromCad(doc);
    expect(synced.materials.map((m) => m.code)).toEqual(['P9', 'P1']);
    expect(synced.attachments.schema_impianto).toBe(true);
    expect(dicoToRow(doc)).toEqual({ dico_number: '4', dico_date: '2026-02-01', client_name: 'Verdi Anna', location: 'Via Roma, Tivoli' });
  });
});
