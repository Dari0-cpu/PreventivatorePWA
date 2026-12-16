// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { buildDashboardData } from '../../dashboard/dashboardModel';
import { SchemaForm } from '../../core/forms';
import { validateDoc } from '../../core/forms/schema';
import { FormServicesContext } from '../../core/forms/services';
import { SchemaPrint } from '../../core/print';
import { contrattoLegacy } from './fixtures';
import {
  computeContrattoAnnualFee,
  contrattoToRow,
  createContrattoFromLibretto,
  createEmptyContratto,
  isContrattoBlank,
  normalizeContratto,
} from './model';
import { contrattoSchema } from './schema';

afterEach(cleanup);

const issuer = { name: 'CRI.MA. IMPIANTI S.R.L.', vat: '17953441007' };
let latest;
function Harness({ initial }) {
  const [doc, setDoc] = useState(initial);
  latest = doc;
  return <SchemaForm schema={contrattoSchema} doc={doc} onChange={setDoc} />;
}
const piano = () => fireEvent.click(screen.getByRole('tab', { name: /2\. Servizi/ }));

describe('modello', () => {
  it('contratto nuovo senza id né numero; bozza vuota', () => {
    const c = createEmptyContratto();
    expect(c.id).toBeUndefined();
    expect(c.contratto_number).toBe('');
    expect(c.profilo).toBe('standard');
    expect(createEmptyContratto('completo').voci_servizio[0].id).toBeTruthy();
    expect(isContrattoBlank(c)).toBe(true);
    expect(isContrattoBlank(contrattoLegacy())).toBe(false);
  });

  it('un contratto vecchio si completa senza perdere dati', () => {
    const c = normalizeContratto(contrattoLegacy());
    expect(c).toMatchObject({ id: 'cnt_mf1_old1', contratto_number: '12', titolo_copertina: 'CONTRATTO CONDOMINIO AURORA' });
    expect(c.committente.ragione_sociale).toBe('Condominio Aurora');
    expect(c.tariffe_extra.chiamata_festivo).toBe('150,00');
    expect(computeContrattoAnnualFee(c)).toBe(1500);
  });

  it('colonne della tabella come il vecchio salvataggio', () => {
    expect(contrattoToRow(contrattoLegacy())).toEqual({
      contratto_number: '12',
      contract_date: '2026-03-10',
      client_name: 'Condominio Aurora',
      location: 'Via Roma, Tivoli',
      annual_fee: 1500,
    });
  });

  it('dal Libretto, senza numero', () => {
    const c = createContrattoFromLibretto({ id: 'lib1', libretto_number: '7', macchine_frigo: [{ sigla: 'GF1', potenza_frigorifera_kw: '14' }] });
    expect(c).toMatchObject({ source_libretto_number: '7', contratto_number: '' });
    expect(c.normativa.include_rcee_tipo2).toBe(true);
    expect(isContrattoBlank(c)).toBe(false);
  });

  it('la Dashboard conta il canone dei contratti a tabella', () => {
    const { kpis } = buildDashboardData({ contratti: [{ ...contrattoLegacy(), data_scadenza: '2999-12-31' }] });
    expect(kpis.canoniAnnuiTotale).toBe(1500);
  });
});

describe('schema', () => {
  it('apre un contratto senza modificarlo; nessun campo obbligatorio', () => {
    const doc = normalizeContratto(contrattoLegacy());
    expect(validateDoc(contrattoSchema, createEmptyContratto())).toEqual([]);
    render(<Harness initial={doc} />);
    expect(latest).toEqual(doc);
  });

  it('il profilo completo attiva copertina, tabella e fasce senza perdere il cliente', () => {
    const start = createEmptyContratto();
    start.committente.ragione_sociale = 'Rossi';
    render(<Harness initial={start} />);
    fireEvent.click(screen.getByRole('radio', { name: /Completo/ }));
    expect(latest).toMatchObject({ profilo: 'completo', include_copertina: true, modalita_corrispettivo: 'tabella', modalita_tariffe_extra: 'fasce' });
    expect(latest.committente.ragione_sociale).toBe('Rossi');
    expect(latest.voci_servizio[0].id).toBeTruthy();
  });

  it('tabella: aggiunge la prima voce e le righe nuove hanno un id', () => {
    render(<Harness initial={createEmptyContratto()} />);
    piano();
    fireEvent.click(screen.getByRole('radio', { name: /Tabella Multi-Servizio/ }));
    expect(latest.voci_servizio).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '+ Aggiungi Servizio' }));
    expect(latest.voci_servizio[1].id).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText('Operazioni comprese (una per riga)')[1], { target: { value: 'Lavaggio' } });
    expect(latest.voci_servizio[1].operazioni_testo).toBe('Lavaggio');
  });

  it('decorrenza e durata ricalcolano la scadenza', () => {
    render(<Harness initial={createEmptyContratto()} />);
    piano();
    fireEvent.change(screen.getByLabelText('Data decorrenza'), { target: { value: '2027-01-01' } });
    expect(latest.data_scadenza).toBe('2027-12-31');
    fireEvent.change(screen.getByLabelText('Durata (anni)'), { target: { value: '2' } });
    expect(latest.data_scadenza).toBe('2028-12-31');
  });

  it('preset esclusioni idrico in coda', () => {
    render(<Harness initial={createEmptyContratto()} />);
    piano();
    fireEvent.click(screen.getByRole('button', { name: /esclusioni Idrico/ }));
    expect(latest.esclusioni).toContain('F-Gas');
    expect(latest.esclusioni).toContain('pompe sommerse');
  });

  it('cliente della rubrica: compila committente e ubicazione vuota', () => {
    const services = { loadClients: () => [{ name: 'Bianchi Srl', vat: '01234567890', address: 'Via Po 1', city: 'Roma' }] };
    render(
      <FormServicesContext.Provider value={services}>
        <Harness initial={createEmptyContratto()} />
      </FormServicesContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Ente/), { target: { value: 'Bianchi Srl' } });
    expect(latest).toMatchObject({ committente: { p_iva: '01234567890', comune: 'Roma' }, ubicazione: { indirizzo: 'Via Po 1', comune: 'Roma' } });
  });
});

describe('stampa', () => {
  it('fascicolo con copertina, parti, apparecchi, tabella economica', () => {
    const { container } = render(<SchemaPrint schema={contrattoSchema} doc={contrattoLegacy()} issuer={issuer} />);
    const text = container.textContent.replace(/\s+/g, ' ');
    ['CONTRATTO CONDOMINIO AURORA', 'Condominio Aurora', '01234567890', 'Daikin', 'Pulizia condizionatori', 'Filtri', 'Scocche', '1500,00', '31/03/2027'].forEach((s) =>
      expect(text).toContain(s),
    );
    expect(container.querySelector('#documento-contratto')).toBeTruthy();
  });
});
