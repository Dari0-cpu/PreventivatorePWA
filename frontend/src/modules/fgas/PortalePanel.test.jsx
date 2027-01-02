// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import { createEmptyFgas, createFgasFromLibretto, isFgasBlank, loadFgasCertDefaults } from './model';
import { PortalePanel } from './PortalePanel';
import { withCertDefaults } from './repository';

const libretto = (n, resp = {}) => ({
  id: `lib${n}`,
  libretto_number: String(n),
  date: '2026-12-10',
  tipologia_intervento: 'nuova_installazione',
  ubicazione: { indirizzo: 'Via Roma', civico: '8', comune: 'Tivoli', provincia: 'RM', destinazione_uso: 'E.1 (1) Abitazioni' },
  responsabile: { nome: 'Mario', cognome: 'Rossi', codice_fiscale: 'RSSMRA80A01H501U', email: 'mario@example.it', ...resp },
  macchine_frigo: [{ sigla: 'GF 1', fabbricante: 'Daikin', modello: 'RXM35', matricola: `J00${n}`, fluido_frigorigeno: 'R32', carica_refrigerante_kg: '0,76' }],
});

let files;
let repo;
beforeEach(() => {
  window.localStorage.clear();
  files = [];
  URL.createObjectURL = vi.fn((blob) => files.push(blob) && 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Panel({ db, libretti, aperta }) {
  const repository = React.useMemo(() => withCertDefaults(createRepository({ table: 'schede_fgas', db, supabase: null, numbering: { field: 'scheda_number' } })), [db]);
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({ moduleId: 'schede_fgas', repository, createEmpty: () => aperta || createEmptyFgas(), isBlank: isFgasBlank, numberField: 'scheda_number', drafts });
  repo = repository;
  return <PortalePanel state={state} libretti={libretti} />;
}

const scrivi = (label, value) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};
const scriviImpresa = async () => {
  scrivi(/certificato F-Gas dell’impresa/, 'IMP-1');
  await screen.findByText(/certificato IMP-1/);
  scrivi(/patentino F-Gas/, 'PR-2');
  await screen.findByText(/patentino PR-2/);
};

describe('PortalePanel', () => {
  it('due libretti -> un file; poi la risposta del portale chiude le schede', async () => {
    render(<Panel db={freshDb()} libretti={[libretto(1), libretto(2, { email: '' })]} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /Libretto N° 1/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Libretto N° 2/ }));
    await scriviImpresa();
    await screen.findByRole('button', { name: 'Scarica file per il portale (1)' });

    scrivi(/Email del cliente/, 'ditta@example.it');
    fireEvent.click(await screen.findByRole('button', { name: 'Scarica file per il portale (2)' }));
    await screen.findByRole('button', { name: 'Ho comunicato: segna trasmesse (2)' });

    expect(files).toHaveLength(1);
    const dom = new DOMParser().parseFromString(await files[0].text(), 'application/xml');
    expect([...dom.querySelectorAll('apparecchiatura > matricola')].map((n) => n.textContent).sort()).toEqual(['J001', 'J002']);
    expect((await repo.list()).map((d) => d.scheda_number).sort()).toEqual(['1', '2']);

    const risposta = '<lista_app><app><codice_univoco>01*123456*00000001</codice_univoco><matricola>J001</matricola></app><app><codice_univoco>01*123456*00000002</codice_univoco><matricola>J002</matricola></app></lista_app>';
    fireEvent.change(screen.getByLabelText('File XML ricevuto dal portale'), { target: { files: [new File([risposta], 'r.xml')] } });
    await waitFor(async () => expect((await repo.list()).every((d) => d.trasmessa && d.apparecchi[0].codice_univoco_banca_dati)).toBe(true));
    await screen.findByText('Nessuna scheda da inviare.');
  });

  it('la scheda aperta e mai salvata entra nel file e viene salvata', async () => {
    render(<Panel db={freshDb()} libretti={[libretto(1)]} aperta={createFgasFromLibretto(libretto(1))} />);
    expect(screen.getByText(/Scheda aperta · Rossi Mario/)).toBeTruthy();
    expect(screen.queryByText(/Libretto N° 1/)).toBeNull();
    await scriviImpresa();
    fireEvent.click(await screen.findByRole('button', { name: 'Scarica file per il portale (1)' }));
    await waitFor(async () => expect(await repo.list()).toMatchObject([{ source_libretto_id: 'lib1', certificato_impresa: 'IMP-1', trasmessa: false }]));
    fireEvent.click(await screen.findByRole('button', { name: /segna trasmesse \(1\)/ }));
    await waitFor(async () => expect((await repo.list())[0].trasmessa).toBe(true));
    expect(await files[0].text()).toContain('<matricola>J001</matricola>');
  });

  it('numeri finti rifiutati; dopo lo scarico patentino e destinazione d’uso si correggono e la scheda riparte', async () => {
    window.localStorage.setItem('crima_fgas_cert_defaults_v1', JSON.stringify({ certificato_impresa: 'FGAS-IMP-DEMO-01', patentino_tecnico: 'PR-DEMO-0001' }));
    render(<Panel db={freshDb()} libretti={[]} />);
    await repo.save({ ...createFgasFromLibretto(libretto(1)), id: 's1' });
    await screen.findByText('Mancano i dati dell’impresa');
    expect(screen.getByRole('button', { name: 'Scarica file per il portale (0)' }).disabled).toBe(true);
    await scriviImpresa();
    fireEvent.click(await screen.findByRole('button', { name: 'Scarica file per il portale (1)' }));
    await screen.findByText(/Nel file del/);

    scrivi(/patentino F-Gas/, 'PR-3');
    await waitFor(async () => expect(await repo.get('s1')).toMatchObject({ patentino_tecnico: 'PR-3', certificato_impresa: 'IMP-1', esportata_il: '' }));
    await waitFor(() => expect(loadFgasCertDefaults().patentino_tecnico).toBe('PR-3'));
    fireEvent.click(screen.getByRole('button', { name: /^Modifica Scheda/ }));
    fireEvent.change(screen.getByLabelText('Destinazione d’uso'), { target: { value: 'E.8' } });
    await waitFor(async () => expect((await repo.get('s1')).destinazione_uso).toBe('E.8'));
    fireEvent.click(await screen.findByRole('button', { name: 'Scarica file per il portale (1)' }));
    await waitFor(() => expect(files).toHaveLength(2));
    const xml = await files[1].text();
    expect(xml).toContain('PR-3');
    expect(xml).toContain('E.8');

    fireEvent.click(await screen.findByRole('button', { name: /segna trasmesse \(1\)/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Rimetti da inviare/ }));
    await screen.findByRole('button', { name: 'Scarica file per il portale (1)' });
    expect(await repo.get('s1')).toMatchObject({ trasmessa: false, esportata_il: '' });
  });

  it('il nuovo patentino non tocca le schede di un altro tecnico né quelle trasmesse', async () => {
    render(<Panel db={freshDb()} libretti={[]} />);
    const base = { ...createFgasFromLibretto(libretto(1)), certificato_impresa: 'IMP-1', patentino_tecnico: 'PR-2' };
    await repo.save({ ...base, id: 'altro', tecnico_nome: 'Luca Verdi', patentino_tecnico: '' });
    await repo.save({ ...base, id: 'fatta', trasmessa: true });
    await repo.save({ ...base, id: 'mia' });
    await waitFor(() => expect(screen.getAllByText(/^Scheda N°/)).toHaveLength(3));
    scrivi('N° patentino F-Gas del tecnico', 'PR-9');
    await waitFor(async () => expect((await repo.get('mia')).patentino_tecnico).toBe('PR-9'));
    expect((await repo.get('altro')).patentino_tecnico).toBe('');
    expect((await repo.get('fatta')).patentino_tecnico).toBe('PR-2');
  });
});
