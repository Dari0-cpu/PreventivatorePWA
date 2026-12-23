// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import { praticaLegacy } from './fixtures';
import { createEmptyRaee, isRaeeBlank } from './model';
import { RaeeModule } from './RaeeModule';

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

function App({ db, onPrint = () => {}, onFgas = () => {}, onSchedule = () => {} }) {
  const repository = React.useMemo(() => createRepository({ table: 'pratiche_raee', db, supabase: null, numbering: { field: 'ddt_number' } }), [db]);
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({ moduleId: 'pratiche_raee', repository, createEmpty: createEmptyRaee, isBlank: isRaeeBlank, numberField: 'ddt_number', drafts });
  const [printMode, setPrintMode] = useState('ddt');
  return <RaeeModule state={state} issuer={{}} printMode={printMode} onChangePrintMode={setPrintMode} onPrint={onPrint} onSchedule={onSchedule} onCreateFgas={onFgas} />;
}

describe('RaeeModule', () => {
  it('riapre una pratica vecchia, la risalva intatta e collega F-Gas e calendario', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'pratiche_raee', db, supabase: null });
    const legacy = praticaLegacy();
    await repo.save(legacy);
    const onFgas = vi.fn();
    const onSchedule = vi.fn();
    render(<App db={db} onFgas={onFgas} onSchedule={onSchedule} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio RAEE \(1\) · 1 in D6/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio RAEE/ }));
    fireEvent.click(screen.getByText('Carla Blu'));
    await waitFor(() => expect(screen.getByLabelText('N° DDT RAEE').value).toBe('5'));
    fireEvent.click(screen.getByRole('button', { name: /Promemoria Calendario/ }));
    expect(onSchedule).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Scheda F-Gas \(R1\)/ }));
    await waitFor(() => expect(onFgas).toHaveBeenCalledTimes(1));
    const [saved] = await repo.list();
    const business = (doc) => Object.fromEntries(Object.entries(doc).filter(([k]) => !k.startsWith('_') && k !== 'updated_at'));
    expect(business(saved)).toEqual(business(legacy));
  });

  it('stampa DDT e schedario', async () => {
    const onPrint = vi.fn();
    render(<App db={freshDb()} onPrint={onPrint} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stampa DDT (1 pag.)' }));
    expect(onPrint).toHaveBeenLastCalledWith('ddt');
    fireEvent.click(screen.getByRole('button', { name: 'Stampa Schedario' }));
    expect(onPrint).toHaveBeenLastCalledWith('schedario');
    fireEvent.click(screen.getByRole('button', { name: /4\. Anteprima/ }));
    fireEvent.click(screen.getByRole('button', { name: /Schedario Carico/ }));
    expect(within(document.querySelector('.doc-frame')).getByText('Schedario di carico e scarico RAEE')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Documento di Trasporto RAEE/ }));
    expect(within(document.querySelector('.doc-frame')).getByText('Documento di trasporto RAEE (DDT “1 contro 1”)')).toBeTruthy();
  });
});
