// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SchemaForm } from '../../core/forms';
import { validateDoc } from '../../core/forms/schema';
import { FormServicesContext } from '../../core/forms/services';
import { SchemaPrint } from '../../core/print';
import { praticaLegacy } from './fixtures';
import {
  computeArchiveDepositSummary,
  computeDepositStatus,
  computeRaeeTotals,
  createEmptyRaee,
  createRaeeFromIntervento,
  createRaeeFromLibretto,
  isRaeeBlank,
  parseRaeeNum,
  raeeToRow,
  saveRaeeDefaults,
} from './model';
import { RaeeLedgerPrint } from './print';
import { withRaeeDefaults } from './repository';
import { raeeSchema } from './schema';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => window.localStorage.clear());

const issuer = { name: 'CRI.MA. IMPIANTI S.R.L.', vat: '17953441007' };
const at = (day) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${day}T10:00:00`));
};

describe('modello', () => {
  it('"1.250" kg = 1,25 kg; i negativi diventano 0', () => {
    expect(parseRaeeNum('1.250')).toBe(1.25);
    expect(parseRaeeNum('1,250')).toBe(1.25);
    expect(parseRaeeNum('-3')).toBe(0);
    expect(parseRaeeNum('')).toBe(0);
  });

  it('il peso si moltiplica per la quantità (vuota = 1 pezzo)', () => {
    expect(computeRaeeTotals(praticaLegacy())).toMatchObject({ totalQty: 3, totalKg: 108.5, byGroup: { R1: 76, R2: 0, R4: 32.5 } });
    expect(computeRaeeTotals({ items: [{ raggruppamento: 'R2', quantita: '', peso_kg: '10' }] }).totalKg).toBe(10);
  });

  it('giacenza D6 e stato della pratica', () => {
    at('2026-11-12');
    expect(computeDepositStatus(praticaLegacy())).toMatchObject({ status: 'pending', daysInDeposit: 10 });
    expect(computeArchiveDepositSummary([praticaLegacy()]).inDeposit).toMatchObject({ R1: 76, R4: 32.5, count: 1 });
  });

  it('pratica nuova senza id né numero, con i dati aziendali predefiniti', () => {
    saveRaeeDefaults({ codice_cdc_d6: 'D6-X', targa_automezzo: 'AA000BB' });
    const r = createEmptyRaee();
    expect(r.id).toBeUndefined();
    expect(r.ddt_number).toBe('');
    expect(r.codice_cdc_d6).toBe('D6-X');
    expect(r.trasporto.targa_automezzo).toBe('AA000BB');
    expect(isRaeeBlank(r)).toBe(true);
    expect(isRaeeBlank(praticaLegacy())).toBe(false);
  });

  it('crea da Libretto e da Rapporto', () => {
    const lib = createRaeeFromLibretto({ id: 'l', libretto_number: '4', responsabile: { ragione_sociale: 'X Srl' }, macchine_frigo: [{}], caldaie: [{}] });
    expect(lib).toMatchObject({ ddt_number: '', origine: 'professionale', source_libretto_number: '4' });
    expect(lib.items.map((i) => i.codice_eer)).toEqual(['16 02 11*', '16 02 14']);
    const int = createRaeeFromIntervento({ rapporto_number: '9', committente: { nome: 'Luca' }, apparecchio: { tipo: 'Caldaia' } });
    expect(int).toMatchObject({ ddt_number: '', source_intervento_number: '9' });
    expect(int.items[0].raggruppamento).toBe('R4');
  });

  it('colonne della tabella; salvando si aggiornano i predefiniti', async () => {
    expect(raeeToRow(praticaLegacy())).toEqual({
      ddt_number: '5',
      regime: 'semplificato_1c1',
      origin_type: 'domestico',
      status: 'in_deposito_d6',
      pickup_date: '2026-11-02',
      client_name: 'Carla Blu',
      location: 'Via Tevere n° 2 00019 Tivoli (RM)',
      total_kg: 108.5,
      xfir_code: '',
    });
    expect(() => raeeToRow({})).not.toThrow();
    await withRaeeDefaults({ save: async (d) => d }).save(praticaLegacy());
    expect(createEmptyRaee()).toMatchObject({ codice_cdc_d6: 'D6-RM-1', destinatario: { nome: 'Isola Ecologica' } });
  });
});

function Harness({ initial }) {
  const [doc, setDoc] = useState(initial);
  return (
    <>
      <SchemaForm schema={raeeSchema} doc={doc} onChange={setDoc} />
      <output data-testid="doc">{JSON.stringify(doc)}</output>
    </>
  );
}
const currentDoc = () => JSON.parse(screen.getByTestId('doc').textContent);
const openApparecchi = () => fireEvent.click(screen.getByRole('tab', { name: '2. Apparecchi RAEE & Trasporto' }));

describe('schema e modulo', () => {
  it('apre una pratica senza modificarla; nessun campo obbligatorio', () => {
    const legacy = praticaLegacy();
    expect(validateDoc(raeeSchema, createEmptyRaee())).toEqual([]);
    render(<Harness initial={legacy} />);
    expect(currentDoc()).toEqual(legacy);
  });

  it('origine e regime riallineano codici EER e stato', () => {
    render(<Harness initial={praticaLegacy()} />);
    fireEvent.click(screen.getByRole('radio', { name: /Professionale/ }));
    expect(currentDoc().items.map((i) => i.codice_eer)).toEqual(['16 02 11*', '16 02 14']);
    fireEvent.click(screen.getByRole('radio', { name: /RENTRI \(xFIR\)/ }));
    expect(currentDoc().stato).toBe('rentri_aperto');
    at('2026-11-12');
    fireEvent.click(screen.getByLabelText(/4ª copia digitale ricevuta/));
    expect(currentDoc()).toMatchObject({ stato: 'rentri_chiuso', rentri: { data_quarta_copia: '2026-11-12' } });
  });

  it('cambiando raggruppamento si aggiornano EER, HP e gas; le righe aggiunte seguono l\'origine', () => {
    render(<Harness initial={praticaLegacy()} />);
    openApparecchi();
    fireEvent.change(screen.getAllByLabelText('Raggruppamento RAEE')[0], { target: { value: 'R2' } });
    expect(currentDoc().items[0]).toMatchObject({ codice_eer: '20 01 36', caratteristica_hp: '', gas_recuperato: false });
    fireEvent.click(screen.getByRole('button', { name: '+ Aggiungi Riga' }));
    const added = currentDoc().items[2];
    expect(added).toMatchObject({ raggruppamento: 'R1', codice_eer: '20 01 23*', quantita: '1' });
    expect(added.id).toBeTruthy();
  });

  it('il preset rapido sostituisce la riga vuota, poi aggiunge', () => {
    render(<Harness initial={createEmptyRaee()} />);
    openApparecchi();
    fireEvent.click(screen.getByRole('button', { name: /Caldaia Murale/ }));
    expect(currentDoc().items).toHaveLength(1);
    expect(currentDoc().items[0]).toMatchObject({ raggruppamento: 'R4', peso_kg: '32' });
    fireEvent.click(screen.getByRole('button', { name: /Climatizzatore Split/ }));
    expect(currentDoc().items).toHaveLength(2);
  });

  it('cliente della rubrica: un\'azienda diventa RAEE professionale', () => {
    const services = { loadClients: () => [{ name: 'Bianchi Srl', vat: '01234567890', address: 'Via Po 1', city: 'Roma' }] };
    render(
      <FormServicesContext.Provider value={services}>
        <Harness initial={createEmptyRaee()} />
      </FormServicesContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText(/Cliente \/ Ragione Sociale/), { target: { value: 'Bianchi Srl' } });
    expect(currentDoc()).toMatchObject({ origine: 'professionale', cliente: { p_iva_cf: '01234567890', comune: 'Roma' } });
    expect(currentDoc().items[0].codice_eer).toBe('16 02 11*');
  });
});

describe('stampa', () => {
  it('DDT con tutti i dati e il totale pesato', () => {
    const { container } = render(<SchemaPrint schema={raeeSchema} doc={praticaLegacy()} issuer={issuer} />);
    const text = container.textContent.replace(/\s+/g, ' ');
    [
      'Documento di trasporto RAEE', 'N° 5', '02/11/2026', '08:30', 'D6-RM-1', 'Fatt. 12/2026', 'Carla Blu', 'BLUCRL70A41H501Z',
      'Via Tevere n° 2 00019 Tivoli (RM)', 'Deposito Preliminare D6', '20 01 23*', 'Split vecchio', 'In sost. con: LG Dualcool',
      'S/N S1', '108.5 kg', 'FR123AB', 'Gas recuperato in bombola.', 'Rapporto N° 9', 'Scheda F-Gas N° 3',
    ].forEach((expected) => expect(text, expected).toContain(expected));
    expect(text).not.toMatch(/undefined|null|NaN/);
  });

  it('schedario: un rigo per pratica e i totali', () => {
    at('2026-11-12');
    const { container } = render(<RaeeLedgerPrint doc={praticaLegacy()} docs={[praticaLegacy()]} issuer={issuer} />);
    const text = container.textContent.replace(/\s+/g, ' ');
    ['Schedario di carico e scarico RAEE', 'Carla Blu', '108.5 kg', 'In Deposito D6', '76 kg'].forEach((e) => expect(text, e).toContain(e));
  });

  it('pratica vuota: nessun errore', () => {
    const { container } = render(<SchemaPrint schema={raeeSchema} doc={createEmptyRaee()} issuer={{}} />);
    expect(container.textContent).not.toMatch(/undefined|null|NaN/);
  });
});
