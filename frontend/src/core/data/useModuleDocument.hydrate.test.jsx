// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDrafts } from './drafts';
import { createRepository } from './repository';
import { freshDb } from './testing/helpers';
import { useModuleDocument } from './useModuleDocument';

afterEach(cleanup);

const createEmpty = () => ({ title: '' });
const hydrate = (doc) => ({ extra: 'sì', ...doc });

describe('useModuleDocument: hydrate', () => {
  it('completa sia la bozza ripresa sia il documento aperto dall\'archivio', async () => {
    const db = freshDb();
    const repository = createRepository({ table: 'verbali_tecnici', db, supabase: null });
    const drafts = createDrafts({ db });
    await drafts.save('m', { title: 'bozza' });
    const { result } = renderHook(() => useModuleDocument({ moduleId: 'm', repository, createEmpty, hydrate, drafts }));

    await waitFor(() => expect(result.current.doc).toEqual({ extra: 'sì', title: 'bozza' }));
    await act(async () => {
      await result.current.select({ title: 'archivio' });
    });
    expect(result.current.doc).toEqual({ extra: 'sì', title: 'archivio' });
    expect(result.current.dirty).toBe(false);
  });
});
