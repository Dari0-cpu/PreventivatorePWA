import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createAttachments, dataUrlToBlob, isAttachmentRef, isDataUrl } from './attachments';
import { createFakeSupabase } from './testing/fakeSupabase';
import { freshDb } from './testing/helpers';
import { createRepository } from './repository';
import { createSync } from './sync';

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const setup = () => {
  const db = freshDb();
  const supabase = createFakeSupabase({ userId: 'u9' });
  return { db, supabase, att: createAttachments({ db, supabase }) };
};

describe('helpers', () => {
  it('riconosce data URL e riferimenti', () => {
    expect(isDataUrl(PIXEL)).toBe(true);
    expect(isDataUrl('http://x')).toBe(false);
    expect(isAttachmentRef({ id: 'a', path: 'u/a.png' })).toBe(true);
    expect(isAttachmentRef({ id: 'a' })).toBe(false);
  });

  it('converte una data URL in Blob con il tipo giusto', () => {
    const blob = dataUrlToBlob(PIXEL);
    expect(blob.type).toBe('image/png');
    expect(blob.size).toBeGreaterThan(10);
  });
});

describe('attachments', () => {
  it('add salva in locale e restituisce { id, path, caption }', async () => {
    const { db, att } = setup();
    const ref = await att.add(new Blob(['abc'], { type: 'image/jpeg' }), { caption: 'Caldaia' });
    expect(ref).toMatchObject({ caption: 'Caldaia' });
    expect(ref.path).toMatch(/^u9\/.+\.jpg$/);
    expect((await db.table('attachments').get(ref.id)).status).toBe('pending');
    expect(await att.pendingCount()).toBe(1);
  });

  it('il file è subito leggibile offline dalla copia locale', async () => {
    const { att } = setup();
    const ref = await att.add(new Blob(['abc'], { type: 'image/png' }));
    const blob = await att.getBlob(ref);
    expect(await blob.text()).toBe('abc');
  });

  it('uploadPending carica nel bucket allegati e segna uploaded', async () => {
    const { supabase, att } = setup();
    const ref = await att.add(new Blob(['abc'], { type: 'image/png' }));
    expect(await att.uploadPending()).toEqual({ uploaded: 1, failed: 0 });
    expect(supabase.__files.has(`allegati/${ref.path}`)).toBe(true);
    expect(await att.pendingCount()).toBe(0);
    expect((await att.uploadPending()).uploaded).toBe(0);
  });

  it('un upload fallito resta in coda e viene riprovato', async () => {
    const { supabase, att } = setup();
    await att.add(new Blob(['abc'], { type: 'image/png' }));
    supabase.__state.failUpload = 'rete assente';
    expect(await att.uploadPending()).toEqual({ uploaded: 0, failed: 1 });
    expect(await att.pendingCount()).toBe(1);
    supabase.__state.failUpload = null;
    expect((await att.uploadPending()).uploaded).toBe(1);
  });

  it('scarica dal server un allegato non presente in locale', async () => {
    const { supabase, att } = setup();
    supabase.__files.set('allegati/u9/x.png', new Blob(['dal-server'], { type: 'image/png' }));
    const blob = await att.getBlob({ id: 'x', path: 'u9/x.png' });
    expect(await blob.text()).toBe('dal-server');
    expect(await att.getBlob({ id: 'x', path: 'u9/x.png' })).toBeTruthy(); // ora in cache
    expect(await att.getBlob({ id: 'zz', path: 'u9/nope.png' })).toBeNull();
  });

  it('converte i base64 di un documento in riferimenti (anche annidati)', async () => {
    const { att } = setup();
    const doc = {
      title: 'Rapporto',
      firma: PIXEL,
      foto: [{ img: PIXEL, note: 'a' }],
      già: { id: 'k', path: 'u9/k.png' },
    };
    const out = await att.convertDataUrlsDeep(doc, { caption: 'x' });
    expect(out.title).toBe('Rapporto');
    expect(isAttachmentRef(out.firma)).toBe(true);
    expect(isAttachmentRef(out.foto[0].img)).toBe(true);
    expect(out.foto[0].note).toBe('a');
    expect(out.già).toEqual({ id: 'k', path: 'u9/k.png' });
    expect(doc.firma).toBe(PIXEL); // l'originale non cambia
    expect(await att.pendingCount()).toBe(2);
  });

  it('remove cancella locale e, se caricato, anche Storage', async () => {
    const { supabase, att } = setup();
    const ref = await att.add(new Blob(['abc'], { type: 'image/png' }));
    await att.uploadPending();
    await att.remove(ref);
    expect(supabase.__files.has(`allegati/${ref.path}`)).toBe(false);
    expect(await att.pendingCount()).toBe(0);
  });

  it('senza sessione add rifiuta', async () => {
    const db = freshDb();
    const supabase = createFakeSupabase({ signedIn: false });
    const att = createAttachments({ db, supabase });
    await expect(att.add(new Blob(['a'], { type: 'image/png' }))).rejects.toThrow(/Accesso/);
  });
});

describe('allegati + sync', () => {
  it("il sync carica gli allegati PRIMA di inviare i documenti che li citano", async () => {
    const db = freshDb();
    const supabase = createFakeSupabase();
    const att = createAttachments({ db, supabase });
    const repo = createRepository({ table: 'rapporti_intervento', db, supabase: null });
    const sync = createSync({ db, supabase, attachments: att });
    const order = [];
    supabase.__state.onUpsert = async () => order.push(`upsert:${supabase.__files.size}`);

    const ref = await att.add(new Blob(['f'], { type: 'image/png' }));
    await repo.save({ foto: [ref] });
    await sync.syncAll();

    expect(order).toEqual(['upsert:1']); // al momento dell'upsert il file era già su Storage
    expect(supabase.serverRows('rapporti_intervento')).toHaveLength(1);
  });
});
