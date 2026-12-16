import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { migrateFromLocalStorage } from './legacy';
import { MIGRATED_TABLES, TABLES, migratedTables } from './tables';
import { fakeStorage, freshDb } from './testing/helpers';

describe('tabelle migrate', () => {
  it('verbali e RCEE passano dal nucleo dati', () => {
    expect(MIGRATED_TABLES).toEqual(['quotes', 'verbali_tecnici', 'rcee_tipo1', 'rcee_tipo2', 'schede_fgas', 'pratiche_raee', 'contratti_manutenzione', 'rapporti_intervento', 'dico_documents', 'libretti_impianto']);
    expect(Object.keys(migratedTables())).toEqual(['quotes', 'verbali_tecnici', 'rcee_tipo1', 'rcee_tipo2', 'schede_fgas', 'pratiche_raee', 'contratti_manutenzione', 'rapporti_intervento', 'dico_documents', 'libretti_impianto']);
    expect(Object.keys(migratedTables(['verbali_tecnici', 'inesistente']))).toEqual(['verbali_tecnici']);
  });

  it('ogni tabella sa costruire le sue colonne anche da un documento vuoto', () => {
    for (const entry of Object.values(TABLES)) {
      expect(() => entry.toRow({}), entry.table).not.toThrow();
    }
  });

  it('verbali: le colonne comprendono l\'ubicazione (location)', () => {
    const row = TABLES.verbali_tecnici.toRow({
      verbale_number: '5',
      tipo: 'collaudo',
      date: '2026-01-01',
      committente: { nome: 'Rossi', indirizzo: 'Via X 1', comune: 'Roma', provincia: 'RM' },
      same_ubicazione: true,
    });
    expect(row).toMatchObject({ verbale_number: '5', verbale_type: 'collaudo', client_name: 'Rossi', location: 'Via X 1 Roma (RM)' });
  });

  it('la migrazione del localStorage tocca solo le tabelle migrate: le altre restano dove sono', async () => {
    const db = freshDb();
    const storage = fakeStorage({
      [TABLES.verbali_tecnici.legacyKey]: [{ id: 'v1', verbale_number: '3', updated_at: '2026-01-01T00:00:00Z' }],
      [TABLES.notes.legacyKey]: [{ id: 'q1', title: 'x', updated_at: '2026-01-01T00:00:00Z' }],
    });
    const summary = await migrateFromLocalStorage({ db, storage, tables: migratedTables() });
    expect(summary.imported).toEqual({ verbali_tecnici: 1 });
    expect(await db.table('verbali_tecnici').count()).toBe(1);
    expect(await db.table('notes').count()).toBe(0);
    // il localStorage non viene toccato
    expect(storage.getItem(TABLES.notes.legacyKey)).not.toBeNull();
    expect(storage.getItem(TABLES.verbali_tecnici.legacyKey)).not.toBeNull();
  });
});
