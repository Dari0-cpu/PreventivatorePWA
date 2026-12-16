import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createFakeSupabase } from './testing/fakeSupabase';
import { freshDb } from './testing/helpers';
import { createRepository } from './repository';
import { createSync } from './sync';
import { getMeta } from './db';

const setup = (supabaseOptions) => {
  const db = freshDb();
  const supabase = createFakeSupabase(supabaseOptions);
  const repo = createRepository({ table: 'quotes', db, supabase: null });
  const sync = createSync({ db, supabase, debounceMs: 5, isOnline: () => !supabase.__state.offline });
  return { db, supabase, repo, sync };
};

const serverRow = (id, overrides = {}) => ({
  id,
  data: { id, object_title: 'dal server', ...overrides.data },
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-01-01T10:00:00.000Z',
  deleted_at: null,
  ...overrides,
});

describe('sync: push', () => {
  it('invia i record modificati e toglie _dirty', async () => {
    const { db, supabase, repo, sync } = setup();
    const saved = await repo.save({ object_title: 'Caldaia', client: { name: 'Rossi' } });

    const report = await sync.syncAll();

    expect(report.pushed).toBe(1);
    const [row] = supabase.serverRows('quotes');
    expect(row).toMatchObject({ id: saved.id, client_name: 'Rossi', deleted_at: null });
    expect(row.data.object_title).toBe('Caldaia');
    expect((await db.table('quotes').get(saved.id))._dirty).toBe(0);
    expect(sync.getStatus()).toMatchObject({ state: 'synced', pending: 0 });
  });

  it('non rimanda ciò che è già sincronizzato', async () => {
    const { supabase, repo, sync } = setup();
    await repo.save({ a: 1 });
    await sync.syncAll();
    await sync.syncAll();
    expect(supabase.__calls.upserts).toHaveLength(1);
  });

  it('propaga la cancellazione con deleted_at e poi rimuove il segnaposto', async () => {
    const { db, supabase, repo, sync } = setup();
    const saved = await repo.save({ a: 1 });
    await sync.syncAll();
    await repo.remove(saved.id);
    await sync.syncAll();

    expect(supabase.serverRows('quotes')[0].deleted_at).toBeTruthy();
    expect(await db.table('quotes').get(saved.id)).toBeUndefined();
  });

  it('se il lotto fallisce riprova un record alla volta e isola quello colpevole', async () => {
    const { supabase, repo, sync } = setup();
    const good = await repo.save({ a: 1 });
    const bad = await repo.save({ a: 2 });
    supabase.__state.failUpsert = (_t, rows) =>
      rows.some((r) => r.id === bad.id) ? { code: '22P02', message: 'boom' } : null;

    const report = await sync.syncAll();

    expect(report.pushed).toBe(1);
    expect(report.errors[0]).toMatch(/boom/);
    expect(supabase.serverRows('quotes').map((r) => r.id)).toEqual([good.id]);
    expect(sync.getStatus()).toMatchObject({ state: 'error', pending: 1 });
  });

  it('segnala il numero duplicato come conflitto, senza perdere il record', async () => {
    const { db, supabase, repo, sync } = setup();
    supabase.__uniqueFields.quotes = 'quote_number';
    supabase.seed('quotes', serverRow('altro', { quote_number: '7' }));
    const mine = await repo.save({ quote_number: '7' });

    const report = await sync.syncAll();

    expect(report.conflicts).toEqual([{ table: 'quotes', id: mine.id }]);
    const raw = await db.table('quotes').get(mine.id);
    expect(raw).toMatchObject({ _dirty: 1, _conflict: 'numero_duplicato' });
    expect(sync.getStatus()).toMatchObject({ state: 'error', conflicts: 1 });

    // dopo la correzione del numero il conflitto sparisce
    await repo.save({ ...(await repo.get(mine.id)), quote_number: '8' });
    await sync.syncAll();
    expect(sync.getStatus()).toMatchObject({ state: 'synced', conflicts: 0 });
  });

  it("una modifica fatta durante l'invio resta da sincronizzare", async () => {
    const { db, supabase, repo, sync } = setup();
    const saved = await repo.save({ v: 1 });
    supabase.__state.onUpsert = async () => {
      supabase.__state.onUpsert = null;
      await new Promise((r) => setTimeout(r, 3));
      await repo.save({ ...saved, v: 2 }); // l'utente modifica mentre si invia
    };

    await sync.syncAll();

    // il secondo giro (rerun non richiesto) non c'è: il record deve risultare ancora da inviare
    expect((await db.table('quotes').get(saved.id))._dirty).toBe(1);
    await sync.syncAll();
    expect(supabase.serverRows('quotes')[0].data.v).toBe(2);
    expect((await db.table('quotes').get(saved.id))._dirty).toBe(0);
  });
});

describe('sync: pull', () => {
  it('scarica i record nuovi dal server', async () => {
    const { db, supabase, repo, sync } = setup();
    supabase.seed('quotes', serverRow('s1'));

    const report = await sync.syncAll();

    expect(report.pulled).toBe(1);
    expect(await repo.get('s1')).toMatchObject({ object_title: 'dal server' });
    expect((await db.table('quotes').get('s1'))._dirty).toBe(0);
  });

  it('è incrementale: il secondo giro non riscarica dati già allineati', async () => {
    const { db, supabase, repo, sync } = setup();
    supabase.seed('quotes', serverRow('s1'));
    await sync.syncAll();
    expect(await getMeta(db, 'pull:quotes')).toBe('2026-01-01T10:00:00.000Z');
    const second = await sync.syncAll();
    expect(second.pulled).toBe(0);
    expect(await repo.list()).toHaveLength(1);
  });

  it('un record locale _dirty più recente non viene sovrascritto dal server', async () => {
    const { supabase, repo, sync } = setup();
    supabase.seed('quotes', serverRow('s1', { updated_at: '2020-01-01T00:00:00.000Z' }));
    await repo.save({ id: 's1', object_title: 'modificato qui' }); // updated_at = adesso

    await sync.syncAll();

    expect(await repo.get('s1')).toMatchObject({ object_title: 'modificato qui' });
    expect(supabase.serverRows('quotes')[0].data.object_title).toBe('modificato qui');
  });

  it('se il server è più recente vince, e la copia locale scartata finisce in conflicts', async () => {
    const { db, supabase, repo, sync } = setup();
    await repo.save({ id: 's1', object_title: 'locale vecchia' });
    supabase.seed(
      'quotes',
      serverRow('s1', { updated_at: '2999-01-01T00:00:00.000Z', data: { object_title: 'server nuovo' } }),
    );

    await sync.syncAll();

    expect(await repo.get('s1')).toMatchObject({ object_title: 'server nuovo' });
    const stash = await db.table('conflicts').toArray();
    expect(stash).toHaveLength(1);
    expect(stash[0].local.object_title).toBe('locale vecchia');
  });

  it('una cancellazione fatta su un altro dispositivo arriva qui', async () => {
    const { supabase, repo, sync } = setup();
    supabase.seed('quotes', serverRow('s1'));
    await sync.syncAll();
    supabase.seed(
      'quotes',
      serverRow('s1', { updated_at: '2026-06-01T00:00:00.000Z', deleted_at: '2026-06-01T00:00:00.000Z' }),
    );
    await sync.syncAll();
    expect(await repo.get('s1')).toBeNull();
  });

  it('notifica gli ascoltatori della tabella dopo un pull', async () => {
    const { supabase, repo, sync } = setup();
    const listener = vi.fn();
    repo.subscribe(listener);
    supabase.seed('quotes', serverRow('s1'));
    await sync.syncAll();
    expect(listener).toHaveBeenCalled();
  });

  it('scarica tutte le pagine quando i record sono tanti', async () => {
    const { supabase, repo, sync } = setup();
    for (let i = 0; i < 1005; i += 1) {
      supabase.seed(
        'quotes',
        serverRow(`id-${String(i).padStart(4, '0')}`, { updated_at: new Date(1.7e12 + i * 1000).toISOString() }),
      );
    }
    await sync.syncAll();
    expect(await repo.list()).toHaveLength(1005);
  }, 30000);
});

describe('sync: stato', () => {
  it('offline: non chiama il server e segnala "offline" con i record in attesa', async () => {
    const { supabase, repo, sync } = setup();
    supabase.__state.offline = true;
    await repo.save({ a: 1 });
    const report = await sync.syncAll();
    expect(report.skipped).toBe('offline');
    expect(supabase.__calls.upserts).toHaveLength(0);
    expect(sync.getStatus()).toMatchObject({ state: 'offline', pending: 1 });
  });

  it('tornato online invia quanto accumulato', async () => {
    const { supabase, repo, sync } = setup();
    supabase.__state.offline = true;
    await repo.save({ a: 1 });
    await sync.syncAll();
    supabase.__state.offline = false;
    await sync.syncAll();
    expect(supabase.serverRows('quotes')).toHaveLength(1);
    expect(sync.getStatus().state).toBe('synced');
  });

  it('senza sessione non sincronizza', async () => {
    const { supabase, repo, sync } = setup({ signedIn: false });
    await repo.save({ a: 1 });
    const report = await sync.syncAll();
    expect(report.skipped).toBe('non autenticato');
    expect(supabase.__calls.upserts).toHaveLength(0);
    expect(sync.getStatus().state).toBe('error');
  });

  it('errore di rete in lettura: stato "error" e i dati locali restano', async () => {
    const { supabase, repo, sync } = setup();
    const saved = await repo.save({ a: 1 });
    supabase.__state.failSelect = { message: 'Failed to fetch' };
    const report = await sync.syncAll();
    expect(report.errors.length).toBeGreaterThan(0);
    expect(sync.getStatus().state).toBe('error');
    expect(await repo.get(saved.id)).toBeTruthy();
  });

  it('avvisa gli ascoltatori dei cambi di stato', async () => {
    const { repo, sync } = setup();
    const states = [];
    sync.subscribe((s) => states.push(s.state));
    await repo.save({ a: 1 });
    await sync.refreshStatus();
    await sync.syncAll();
    expect(states).toContain('pending');
    expect(states).toContain('syncing');
    expect(states.at(-1)).toBe('synced');
  });

  it('start(): parte da solo dopo un salvataggio (debounce)', async () => {
    const { supabase, repo, sync } = setup();
    const stop = sync.start();
    await new Promise((r) => setTimeout(r, 30));
    await repo.save({ a: 1 });
    await vi.waitFor(() => expect(supabase.serverRows('quotes')).toHaveLength(1), { timeout: 2000 });
    stop();
  });

  it('chiamate sovrapposte vengono accorpate', async () => {
    const { supabase, repo, sync } = setup();
    await repo.save({ a: 1 });
    await Promise.all([sync.syncAll(), sync.syncAll(), sync.syncAll()]);
    expect(supabase.__calls.upserts).toHaveLength(1);
  });

  it('registra lastFullSyncAt a sync completo', async () => {
    const { db, repo, sync } = setup();
    await repo.save({ a: 1 });
    await sync.syncAll();
    expect(await getMeta(db, 'lastFullSyncAt')).toBeTruthy();
  });
});
