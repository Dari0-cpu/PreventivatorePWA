import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { cleanupLegacyStorage, migrateFromLocalStorage } from './legacy';
import { getMeta, setMeta } from './db';
import { fakeStorage, freshDb } from './testing/helpers';

const quote = (id, updated_at = '2026-03-01T10:00:00.000Z') => ({
  id,
  quote_number: '1',
  updated_at,
  _localOnly: true,
});

describe('migrateFromLocalStorage', () => {
  it('importa gli archivi come _dirty senza toccare il localStorage', async () => {
    const db = freshDb();
    const storage = fakeStorage({
      crima_quotes_archive: [quote('q1'), quote('q2')],
      crima_notes_archive: [{ id: 'n1', title: 'x', updated_at: '2026-03-01T10:00:00.000Z' }],
      'pv:draft:v1': { client: { name: 'Bozza' } },
    });

    const summary = await migrateFromLocalStorage({ db, storage });

    expect(summary.imported).toMatchObject({ quotes: 2, notes: 1 });
    expect(summary.draft).toBe(true);
    const row = await db.table('quotes').get('q1');
    expect(row).toMatchObject({ _dirty: 1, _deleted: 0 });
    expect(row._localOnly).toBeUndefined();
    expect((await db.table('drafts').get('quotes')).doc.client.name).toBe('Bozza');
    expect(storage.keys()).toContain('crima_quotes_archive'); // niente cancellato
  });

  it('è idempotente e non sovrascrive un record locale più recente', async () => {
    const db = freshDb();
    const storage = fakeStorage({ crima_quotes_archive: [quote('q1', '2026-03-01T10:00:00.000Z')] });
    await migrateFromLocalStorage({ db, storage });
    await db.table('quotes').update('q1', { updated_at: '2026-04-01T10:00:00.000Z', note: 'nuova' });

    const again = await migrateFromLocalStorage({ db, storage });

    expect(again.imported.quotes).toBe(0);
    expect((await db.table('quotes').get('q1')).note).toBe('nuova');
    expect(await db.table('quotes').count()).toBe(1);
  });

  it('ignora JSON corrotto e chiavi assenti', async () => {
    const db = freshDb();
    const storage = fakeStorage();
    storage.setItem('crima_quotes_archive', '{non json');
    const summary = await migrateFromLocalStorage({ db, storage });
    expect(summary.imported).toEqual({});
    expect(await db.table('quotes').count()).toBe(0);
  });

  it('assegna un id ai record che non ce l\'hanno', async () => {
    const db = freshDb();
    const storage = fakeStorage({ crima_notes_archive: [{ title: 'senza id' }] });
    await migrateFromLocalStorage({ db, storage });
    const [row] = await db.table('notes').toArray();
    expect(row.id).toBeTruthy();
  });

  it('la bozza più recente del vecchio localStorage sostituisce la copia di un import precedente', async () => {
    const db = freshDb();
    // copia rimasta da quando il preventivo non era ancora migrato
    await db.table('drafts').put({ moduleId: 'quotes', doc: { a: 'vecchia' } });
    const storage = fakeStorage({ 'pv:draft:v1': { a: 'ultima' } });
    await migrateFromLocalStorage({ db, storage });
    expect((await db.table('drafts').get('quotes')).doc.a).toBe('ultima');
  });

  it('la bozza si importa una volta sola: scartata, non torna', async () => {
    const db = freshDb();
    const storage = fakeStorage({ 'pv:draft:v1': { a: 1 } });
    await migrateFromLocalStorage({ db, storage });
    await db.table('drafts').delete('quotes');
    const again = await migrateFromLocalStorage({ db, storage });
    expect(again.draft).toBe(false);
    expect(await db.table('drafts').get('quotes')).toBeUndefined();
  });

  it('la bozza del preventivo resta dov’è finché il modulo non è migrato', async () => {
    const db = freshDb();
    const storage = fakeStorage({ 'pv:draft:v1': { a: 1 } });
    await migrateFromLocalStorage({ db, storage, tables: {} });
    expect(await db.table('drafts').get('quotes')).toBeUndefined();
  });

  it('un documento eliminato e già sincronizzato non risorge al riavvio', async () => {
    const db = freshDb();
    const storage = fakeStorage({ crima_quotes_archive: [quote('q1')] });
    await migrateFromLocalStorage({ db, storage });
    await db.table('quotes').delete('q1'); // il sync toglie il segnaposto dopo l'invio
    await migrateFromLocalStorage({ db, storage });
    expect(await db.table('quotes').count()).toBe(0);
  });
});

describe('cleanupLegacyStorage', () => {
  const migrated = async () => {
    const db = freshDb();
    const storage = fakeStorage({ crima_quotes_archive: [quote('q1')], 'pv:draft:v1': { a: 1 } });
    await migrateFromLocalStorage({ db, storage });
    return { db, storage };
  };

  it('non cancella nulla prima di un sync completo', async () => {
    const { db, storage } = await migrated();
    expect(await cleanupLegacyStorage({ db, storage })).toEqual([]);
    expect(storage.keys()).toContain('crima_quotes_archive');
  });

  it('non cancella se restano record da sincronizzare', async () => {
    const { db, storage } = await migrated();
    await setMeta(db, 'lastFullSyncAt', new Date(Date.now() + 1000).toISOString());
    expect(await cleanupLegacyStorage({ db, storage })).toEqual([]);
    expect(storage.keys()).toContain('crima_quotes_archive');
  });

  it('cancella le chiavi migrate dopo un sync riuscito e a zero record in coda', async () => {
    const { db, storage } = await migrated();
    await db.table('quotes').update('q1', { _dirty: 0 });
    await setMeta(db, 'lastFullSyncAt', new Date(Date.now() + 1000).toISOString());

    const removed = await cleanupLegacyStorage({ db, storage });

    expect(removed.sort()).toEqual(['crima_quotes_archive', 'pv:draft:v1']);
    expect(storage.keys()).toEqual([]);
    expect((await getMeta(db, 'migration')).keys).toEqual([]);
  });

  it('un sync precedente alla migrazione non basta', async () => {
    const { db, storage } = await migrated();
    await db.table('quotes').update('q1', { _dirty: 0 });
    await setMeta(db, 'lastFullSyncAt', '2000-01-01T00:00:00.000Z');
    expect(await cleanupLegacyStorage({ db, storage })).toEqual([]);
  });
});
