// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDrafts } from './drafts';
import { createRepository } from './repository';
import { freshDb } from './testing/helpers';
import { useModuleDocument } from './useModuleDocument';

afterEach(cleanup);

const createEmpty = (tipo = 'prova_gas') => ({ tipo, verbale_number: '', committente: { nome: '' } });
const isBlank = (d) => !d?.committente?.nome;

function setup(db = freshDb()) {
  const repository = createRepository({
    table: 'verbali_tecnici',
    db,
    supabase: null,
    numbering: { field: 'verbale_number' },
  });
  const drafts = createDrafts({ db });
  const hook = renderHook(() =>
    useModuleDocument({ moduleId: 'verbali_tecnici', repository, createEmpty, isBlank, numberField: 'verbale_number', drafts }),
  );
  return { db, repository, drafts, ...hook };
}

describe('useModuleDocument', () => {
  it('parte con un documento nuovo e vuoto', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.doc.verbale_number).toBe('');
    expect(result.current.dirty).toBe(false);
    expect(result.current.restored).toBe(false);
  });

  it('salva assegnando id e numero al primo salvataggio, e non al resto', async () => {
    const { result, repository } = setup();
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.setDoc({ ...result.current.doc, committente: { nome: 'Rossi' } }));
    expect(result.current.dirty).toBe(true);

    await act(async () => {
      await result.current.save();
    });
    expect(result.current.doc.id).toBeTruthy();
    expect(result.current.doc.verbale_number).toBe('1');
    expect(result.current.dirty).toBe(false);
    await waitFor(() => expect(result.current.docs).toHaveLength(1));

    // secondo salvataggio: stesso numero
    act(() => result.current.setDoc({ ...result.current.doc, committente: { nome: 'Rossi Srl' } }));
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.doc.verbale_number).toBe('1');
    expect((await repository.list())).toHaveLength(1);
  });

  it('i numeri continuano: il secondo documento è il 2', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.ready).toBe(true));
    for (const nome of ['A', 'B']) {
      await act(async () => {
        await result.current.create();
      });
      act(() => result.current.setDoc({ ...result.current.doc, committente: { nome } }));
      await act(async () => {
        await result.current.save();
      });
    }
    expect(result.current.doc.verbale_number).toBe('2');
  });

  it('salva la bozza in automatico e la riprende al riavvio', async () => {
    const first = setup();
    await waitFor(() => expect(first.result.current.ready).toBe(true));
    act(() => first.result.current.setDoc({ ...first.result.current.doc, committente: { nome: 'Bozza Srl' } }));
    await waitFor(async () => expect(await first.drafts.load('verbali_tecnici')).toMatchObject({ committente: { nome: 'Bozza Srl' } }), { timeout: 2000 });
    first.unmount();

    const second = setup(first.db);
    await waitFor(() => expect(second.result.current.ready).toBe(true));
    expect(second.result.current.restored).toBe(true);
    expect(second.result.current.doc.committente.nome).toBe('Bozza Srl');
    expect(second.result.current.dirty).toBe(true);
  });

  it('dopo il salvataggio la bozza viene cancellata', async () => {
    const { result, drafts } = setup();
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.setDoc({ ...result.current.doc, committente: { nome: 'X' } }));
    await waitFor(async () => expect(await drafts.has('verbali_tecnici')).toBe(true), { timeout: 2000 });
    await act(async () => {
      await result.current.save();
    });
    expect(await drafts.has('verbali_tecnici')).toBe(false);
  });

  it('un documento vuoto non diventa bozza', async () => {
    const { result, drafts } = setup();
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.setDoc({ ...result.current.doc, tipo: 'collaudo' }));
    await new Promise((r) => setTimeout(r, 600));
    expect(await drafts.has('verbali_tecnici')).toBe(false);
  });

  it('select apre un documento salvato (non modificato) ed elimina la bozza', async () => {
    const { result, repository, drafts } = setup();
    const saved = await repository.save({ ...createEmpty(), committente: { nome: 'Archivio' } });
    await waitFor(() => expect(result.current.docs).toHaveLength(1));
    await act(async () => {
      await result.current.select(saved);
    });
    expect(result.current.doc.committente.nome).toBe('Archivio');
    expect(result.current.dirty).toBe(false);
    expect(await drafts.has('verbali_tecnici')).toBe(false);
  });

  it('remove elimina dall\'archivio e, se era aperto, ne apre uno nuovo', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.setDoc({ ...result.current.doc, committente: { nome: 'Da cancellare' } }));
    let saved;
    await act(async () => {
      saved = await result.current.save();
    });
    await act(async () => {
      await result.current.remove(saved.id);
    });
    expect(result.current.doc.id).toBeUndefined();
    await waitFor(() => expect(result.current.docs).toHaveLength(0));
  });

  it('modifiche fatte durante il salvataggio non si perdono', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.setDoc({ ...result.current.doc, committente: { nome: 'Uno' } }));
    let pending;
    act(() => {
      pending = result.current.save();
    });
    act(() => result.current.setDoc({ ...result.current.doc, committente: { nome: 'Due' } }));
    await act(async () => {
      await pending;
    });
    expect(result.current.doc.committente.nome).toBe('Due');
    expect(result.current.doc.id).toBeTruthy();
    expect(result.current.dirty).toBe(true);
  });
});
