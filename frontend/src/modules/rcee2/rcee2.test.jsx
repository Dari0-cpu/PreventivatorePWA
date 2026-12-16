// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SchemaForm } from '../../core/forms';
import { getPath, schemaTabs, validateDoc } from '../../core/forms/schema';
import { SchemaPrint } from '../../core/print';
import { rceeCompletoLegacy, rceeDaCompilareLegacy } from './fixtures';
import {
  CONTROLLI_T2_SEZ_D,
  clearRcee2FieldMeasurements,
  createEmptyRcee2,
  createEmptyRcee2GruppoFrigo,
  createRcee2FromLibretto,
  isRcee2Blank,
  rcee2SearchText,
  rcee2ToRow,
} from './model';
import { rcee2Schema } from './schema';

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

const issuer = { name: 'CRI.MA. IMPIANTI S.R.L.', vat: '17953441007' };

describe('modello', () => {
  it('un rapporto nuovo non ha id né numero: li assegna il primo salvataggio', () => {
    const r = createEmptyRcee2();
    expect(r.id).toBeUndefined();
    expect(r.rcee_number).toBe('');
    expect(r.tipo_controllo).toBe('prima_messa_in_esercizio');
    expect(r.gruppi_frigo).toHaveLength(1);
    expect(r.gruppi_frigo[0]).toMatchObject({ sigla: 'GF 1', num_circuiti: '1' });
    expect(Object.keys(r.controlli_impianto)).toHaveLength(CONTROLLI_T2_SEZ_D.length);
  });

  it('precompila dal Libretto: macchine, potenze totali, responsabile', () => {
    const r = createRcee2FromLibretto({
      id: 'lib-9',
      libretto_number: '9',
      committente_nome: 'Verdi Srl',
      tipologia_intervento: 'nuova_installazione',
      ubicazione: { indirizzo: 'Via Roma' },
      macchine_frigo: [
        { fabbricante: 'Daikin', potenza_frigorifera_kw: '2,5', potenza_termica_kw: '3', fluido_frigorigeno: 'R32' },
        { potenza_frigorifera_kw: '1,25' },
      ],
    });
    expect(r.id).toBeUndefined();
    expect(r.rcee_number).toBe('');
    expect(r.source_libretto_number).toBe('9');
    expect(r.tipo_controllo).toBe('prima_messa_in_esercizio');
    expect(r.potenza_frigo_tot_kw).toBe('3.75');
    expect(r.potenza_termica_tot_kw).toBe('3');
    expect(r.responsabile.ragione_sociale).toBe('Verdi Srl');
    expect(r.doc_check.libretto_presente).toBe('si');
    expect(r.gruppi_frigo.map((g) => g.sigla)).toEqual(['GF 1', 'GF 2']);
    expect(createRcee2FromLibretto({}).gruppi_frigo).toHaveLength(1);
  });

  it('"Svuota misure" azzera data, controlli, esito e misure ma non i dati di targa', () => {
    const out = clearRcee2FieldMeasurements(rceeCompletoLegacy());
    expect(out).toMatchObject({ data_controllo: '', ora_arrivo: '', ora_partenza: '', impianto_puo_funzionare: '' });
    expect(Object.values(out.controlli_impianto).every((v) => v === '')).toBe(true);
    expect(out.gruppi_frigo[0]).toMatchObject({ t_condensazione: '', corrente_misurata_a: '', modalita_prova: '', fabbricante: 'Daikin', id: 'rcee_gf_a1' });
  });

  it('colonne, ricerca e documento vuoto', () => {
    expect(rcee2ToRow(rceeCompletoLegacy())).toEqual({
      rcee_number: '12',
      codice_catasto: 'RM-0099887',
      control_date: '2026-06-10',
      client_name: 'Neri Luca',
      location: 'Via dei Larici, Tivoli',
    });
    expect(() => rcee2ToRow({})).not.toThrow();
    const text = rcee2SearchText(rceeCompletoLegacy());
    ['12', 'rm-0099887', 'neri', 'tivoli'].forEach((q) => expect(text).toContain(q));
    expect(isRcee2Blank(createEmptyRcee2())).toBe(true);
    expect(isRcee2Blank(rceeCompletoLegacy())).toBe(false);
  });
});

describe('schema', () => {
  it('ha tre schede e nessun campo obbligatorio', () => {
    expect(schemaTabs(rcee2Schema)).toEqual(['1. Sez. A–C (Impianto)', '2. Sez. D (Controlli)', '3. Sez. E–F (Misure & Esito)']);
    expect(validateDoc(rcee2Schema, createEmptyRcee2())).toEqual([]);
  });

  it('ogni percorso dello schema esiste nel formato salvato e ogni dato della riga è modificabile', () => {
    const saved = rceeCompletoLegacy();
    const empty = createEmptyRcee2();
    for (const field of rcee2Schema.sections.flatMap((s) => s.fields)) {
      const path = field.path || field.id;
      expect(getPath(saved, path) !== undefined || getPath(empty, path) !== undefined, path).toBe(true);
    }
    const repeater = rcee2Schema.sections.flatMap((s) => s.fields).find((f) => f.id === 'gruppi_frigo');
    const rowIds = new Set(repeater.fields.map((f) => f.id));
    const rowKeys = Object.keys(createEmptyRcee2GruppoFrigo()).filter((k) => k !== 'id');
    expect(rowKeys.filter((k) => !rowIds.has(k))).toEqual([]);
    expect([...rowIds].filter((k) => !rowKeys.includes(k))).toEqual([]);
  });

  it('il modulo apre un rapporto salvato senza modificarlo', () => {
    const legacy = rceeCompletoLegacy();
    function Harness() {
      const [doc, setDoc] = useState(legacy);
      return (
        <>
          <SchemaForm schema={rcee2Schema} doc={doc} onChange={setDoc} />
          <output data-testid="doc">{JSON.stringify(doc)}</output>
        </>
      );
    }
    render(<Harness />);
    expect(screen.getByLabelText('N° Rapporto RCEE Tipo 2').value).toBe('12');
    fireEvent.click(screen.getByRole('tab', { name: '3. Sez. E–F (Misure & Esito)' }));
    expect(screen.getByLabelText('Corrente assorbita misurata (A)').value).toBe('16,3');
    expect(JSON.parse(screen.getByTestId('doc').textContent)).toEqual(legacy);
  });
});

const printOf = (doc) => {
  const { container } = render(<SchemaPrint schema={rcee2Schema} doc={doc} issuer={issuer} />);
  return { container, text: container.textContent.replace(/\s+/g, ' ') };
};

describe('stampa', () => {
  it('stampa tutti i dati del rapporto salvato, in tre pagine', () => {
    const { container, text } = printOf(rceeCompletoLegacy());
    expect(container.querySelectorAll('.pk-page-break')).toHaveLength(2);
    [
      'Rapporto di controllo di efficienza energetica Tipo 2',
      'N° 12',
      'RM-0099887',
      'Via dei Larici n° 4',
      'Tivoli (RM) 00019',
      'Sc. A · P. 1 · Int. 3',
      'Fg. 7 · Part. 89 · Sub. 2',
      'IT001E99999999',
      '12,5 kW',
      '14 kW',
      'Neri Luca',
      'NRELCU70A01H501Z',
      '22 °f',
      'Non pertinente',
      'Acqua dura',
      'Gruppo Frigo / PdC GF 1 — Daikin Altherma 3 · Matricola: DK123456 · Anno: 2022',
      'R32 · 1,4 kg',
      '3,8 kW / 3,2 kW',
      '1 / 2',
      '6,5 K / °C',
      '45 °C',
      '3,6 kW',
      '16,3 A',
      'Impianto regolare.',
      'Pulire i filtri.',
      '10/06/2026',
      '10/06/2028',
      '10:00 / 11:30',
      'PF-5566',
    ].forEach((expected) => expect(text, expected).toContain(expected));
  });

  it('spunta le caselle giuste', () => {
    const { container } = printOf(rceeCompletoLegacy());
    const boxes = (needle) => {
      const row = [...container.querySelectorAll('.pk-table tr')].find((r) => r.textContent.includes(needle));
      return [...row.querySelectorAll('.pk-box')].map((b) => b.classList.contains('is-checked'));
    };
    expect(boxes('Libretto compilato in tutte le sue parti')).toEqual([false, true, false]);
    expect(boxes('Filtri puliti')).toEqual([false, true, false]);
    expect(boxes('Assenza perdite gas refrigerante')).toEqual([true, false]);
    expect(boxes('indiretta fughe')).toEqual([false, false, false]);
  });

  it('un rapporto da compilare in loco, o nuovo, si stampa senza "undefined" né errori', () => {
    for (const doc of [rceeDaCompilareLegacy(), createEmptyRcee2()]) {
      const { container, text } = printOf(doc);
      expect(text).not.toMatch(/undefined|null|NaN/);
      expect(text).toContain('____ / ____ / ________');
      expect(container.querySelectorAll('.is-blank').length).toBeGreaterThan(20);
      cleanup();
    }
  });
});
