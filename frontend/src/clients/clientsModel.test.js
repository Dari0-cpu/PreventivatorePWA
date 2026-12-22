import { describe, expect, it } from 'vitest';
import { buildClientDirectory, clientKey } from './clientsModel';

describe('clienti dai documenti', () => {
  it('riconosce lo stesso cliente scritto in modi diversi', () => {
    expect(clientKey('ROSSI  Mario')).toBe(clientKey('Mario Rossi'));
    expect(clientKey('Verdi S.r.l.')).toBe(clientKey('verdi srl'));
    expect(clientKey('Niccolò')).toBe(clientKey('Niccolo'));
    expect(clientKey('')).toBe('');
  });

  it('unisce i documenti e completa i recapiti mancanti; vince la rubrica', () => {
    const items = [
      { id: '1', module: 'quote', raw: { client: { name: 'Mario Rossi', phone: '111', email: '' } } },
      { id: '2', module: 'interventi', raw: { committente: { nome: 'Rossi Mario', email: 'm@r.it', comune: 'Roma', provincia: 'RM' } } },
      { id: '3', module: 'quote', raw: { client: { name: '' } } },
      { id: '4', module: 'contratti', raw: { committente: { ragione_sociale: 'Alfa Srl', cognome: 'X', provincia: 'RM' } } },
    ];
    const list = buildClientDirectory(items, [{ name: 'Mario Rossi', phone: '222' }]);
    expect(list.map((c) => c.client.name)).toEqual(['Alfa Srl', 'Mario Rossi']);
    expect(list[0].client.province).toBe('');
    expect(list[1].client).toMatchObject({ phone: '222', email: 'm@r.it', city: 'Roma' });
    expect(list[1].items.map((i) => i.id)).toEqual(['1', '2']);
  });

  it('il responsabile di un impianto non presta i recapiti a un altro committente', () => {
    const raw = { committente_nome: 'Condominio Uno', responsabile: { cognome: 'Bianchi', nome: 'Ugo', telefono: '333' } };
    const [entry] = buildClientDirectory([{ id: '1', module: 'libretto', raw }]);
    expect(entry.client).toMatchObject({ name: 'Condominio Uno', phone: '' });
  });
});
