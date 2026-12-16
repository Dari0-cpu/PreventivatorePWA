import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from './drafts';
import { freshDb } from './testing/helpers';

describe('drafts', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  it('salva, rilegge e cancella la bozza di un modulo', async () => {
    const drafts = createDrafts({ db: freshDb() });
    expect(await drafts.load('dico')).toBeNull();
    await drafts.save('dico', { a: 1 });
    expect(await drafts.load('dico')).toEqual({ a: 1 });
    expect(await drafts.has('dico')).toBe(true);
    await drafts.clear('dico');
    expect(await drafts.has('dico')).toBe(false);
  });

  it('le bozze dei moduli sono indipendenti', async () => {
    const drafts = createDrafts({ db: freshDb() });
    await drafts.save('dico', { a: 1 });
    await drafts.save('verbali', { b: 2 });
    expect(await drafts.load('dico')).toEqual({ a: 1 });
    expect(await drafts.load('verbali')).toEqual({ b: 2 });
  });

  it('il saver salva 400 ms dopo l\'ultima modifica, una volta sola', async () => {
    const drafts = createDrafts({ db: freshDb() });
    const onSaved = vi.fn();
    const saver = drafts.createSaver('dico', { onSaved });

    saver.schedule({ v: 1 });
    await vi.advanceTimersByTimeAsync(300);
    saver.schedule({ v: 2 });
    await vi.advanceTimersByTimeAsync(300);
    expect(await drafts.load('dico')).toBeNull(); // ancora in attesa

    await vi.advanceTimersByTimeAsync(150);
    expect(await drafts.load('dico')).toEqual({ v: 2 });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('flush salva subito l\'ultima modifica in attesa', async () => {
    const drafts = createDrafts({ db: freshDb() });
    const saver = drafts.createSaver('dico');
    saver.schedule({ v: 9 });
    expect(await saver.flush()).toBe(true);
    expect(await drafts.load('dico')).toEqual({ v: 9 });
    expect(await saver.flush()).toBe(false);
  });

  it('cancel scarta la modifica in attesa', async () => {
    const drafts = createDrafts({ db: freshDb() });
    const saver = drafts.createSaver('dico');
    saver.schedule({ v: 1 });
    saver.cancel();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await drafts.load('dico')).toBeNull();
  });
});
