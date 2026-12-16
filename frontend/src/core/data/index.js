import { createAttachments } from './attachments';
import { getDb } from './db';
import { cleanupLegacyStorage, migrateFromLocalStorage } from './legacy';
import { createRepository } from './repository';
import { createSync } from './sync';
import { migratedTables } from './tables';

/**
 * Punto d'ingresso del nucleo dati. Non è ancora collegato all'app: lo
 * accenderanno i moduli migrati nella Fase 3 con `initData()`.
 */

let attachments = null;
let sync = null;
const repositories = new Map();

export function getAttachments() {
  if (!attachments) attachments = createAttachments();
  return attachments;
}

export function getSync() {
  if (!sync) sync = createSync({ attachments: getAttachments(), tables: migratedTables() });
  return sync;
}

/** Repository condiviso di una tabella (uno solo per tabella). */
export function getRepository(table, options = {}) {
  if (!repositories.has(table)) repositories.set(table, createRepository({ table, ...options }));
  return repositories.get(table);
}

/** Apre il database, importa il vecchio localStorage e avvia la sincronizzazione. */
export async function initData() {
  await getDb().open();
  await migrateFromLocalStorage({ tables: migratedTables() });
  const instance = getSync();
  instance.start();
  return instance;
}

/** Da chiamare dopo un sync riuscito: libera il vecchio localStorage (se sicuro). */
export function cleanupMigratedLegacyStorage() {
  return cleanupLegacyStorage({ tables: migratedTables() });
}
