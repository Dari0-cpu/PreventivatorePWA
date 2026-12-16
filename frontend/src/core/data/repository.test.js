import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createFakeSupabase } from './testing/fakeSupabase';
import { freshDb } from './testing/helpers';
import { createRepository } from './repository';

const make = (options = {}) => {
  const db = freshDb();
  return { db, repo: createRepository({ table: 'quotes', db, supabase: null, ...options }) };
};

describe('repository', () => {
  it('salva assegnando id e date, e rilegge il documento', async () => {
    const { repo } = make();
    const saved = await repo.save({ object_title: 'Caldaia' });
    expect(saved.id).toBeTruthy();
    expect(saved.created_at).toBeTruthy();
    expect(saved.updated_at).toBeTruthy();
    expect(await repo.get(saved.id)).toMatchObject({ object_title: 'Caldaia' });
  });

  it('non espone i campi interni _dirty/_deleted', async () => {
    const { repo, db } = make();
    const saved = await repo.save({ object_title: 'x' });
    const raw = await db.table('quotes').get(saved.id);
    expect(raw._dirty).toBe(1);
    const [listed] = await repo.list();
    expect(Object.keys(listed).filter((k) => k.startsWith('_'))).toEqual([]);
  });

  it('aggiorna un documento esistente conservando created_at', async () => {
    const { repo } = make();
    const first = await repo.save({ object_title: 'a' });
    await new Promise((r) => setTimeout(r, 5));
    const second = await repo.save({ ...first, object_title: 'b' });
    expect(second.id).toBe(first.id);
    expect(second.created_at).toBe(first.created_at);
    expect(second.updated_at > first.updated_at).toBe(true);
    expect(await repo.list()).toHaveLength(1);
  });

  it('list ordina dal più recente', async () => {
    const { repo } = make();
    const a = await repo.save({ object_title: 'a' });
    await new Promise((r) => setTimeout(r, 5));
    const b = await repo.save({ object_title: 'b' });
    expect((await repo.list()).map((d) => d.id)).toEqual([b.id, a.id]);
  });

  it('remove lascia un segnaposto: sparisce dalla lista ma resta da sincronizzare', async () => {
    const { repo, db } = make();
    const saved = await repo.save({ object_title: 'x' });
    expect(await repo.remove(saved.id)).toBe(true);
    expect(await repo.list()).toEqual([]);
    expect(await repo.get(saved.id)).toBeNull();
    const raw = await db.table('quotes').get(saved.id);
    expect(raw).toMatchObject({ _deleted: 1, _dirty: 1 });
    expect(await repo.remove('inesistente')).toBe(false);
  });

  it('subscribe avvisa a ogni salvataggio/cancellazione e si può annullare', async () => {
    const { repo } = make();
    const listener = vi.fn();
    const off = repo.subscribe(listener);
    const saved = await repo.save({ a: 1 });
    await repo.remove(saved.id);
    expect(listener).toHaveBeenCalledTimes(2);
    off();
    await repo.save({ a: 2 });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('assegna il numero al primo salvataggio, non ai successivi', async () => {
    const { repo } = make({ numbering: { field: 'quote_number' } });
    const a = await repo.save({ object_title: 'a' });
    const b = await repo.save({ object_title: 'b' });
    expect([a.quote_number, b.quote_number]).toEqual(['1', '2']);
    const again = await repo.save({ ...a, object_title: 'a2' });
    expect(again.quote_number).toBe('1');
  });

  it('non riusa il numero di un documento cancellato', async () => {
    const { repo } = make({ numbering: { field: 'quote_number' } });
    const a = await repo.save({});
    await repo.remove(a.id);
    const b = await repo.save({});
    expect(b.quote_number).toBe('2');
  });

  it('rispetta un numero già scritto a mano', async () => {
    const { repo } = make({ numbering: { field: 'quote_number' } });
    const a = await repo.save({ quote_number: '45' });
    expect(a.quote_number).toBe('45');
    expect((await repo.save({})).quote_number).toBe('46');
  });

  it('online usa il contatore del server', async () => {
    const supabase = createFakeSupabase();
    const db = freshDb();
    const repo = createRepository({
      table: 'quotes',
      db,
      supabase,
      numbering: { field: 'quote_number' },
    });
    expect((await repo.save({})).quote_number).toBe('1');
    expect(supabase.__calls.rpc).toHaveLength(1);
  });

  it('findBy cerca su una colonna indicizzata (il numero)', async () => {
    const { repo } = make({ numbering: { field: 'quote_number' } });
    const a = await repo.save({});
    expect((await repo.findBy('quote_number', a.quote_number)).map((d) => d.id)).toEqual([a.id]);
  });

  it('rifiuta una tabella sconosciuta', () => {
    expect(() => createRepository({ table: 'boh', db: freshDb() })).toThrow(/sconosciuta/);
  });
});
