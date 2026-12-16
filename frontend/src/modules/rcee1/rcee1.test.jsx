// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SchemaForm } from '../../core/forms';
import { buildDefaults, getPath, schemaTabs, validateDoc, visibleSections } from '../../core/forms/schema';
import { FormServicesContext } from '../../core/forms/services';
import { SchemaPrint } from '../../core/print';
import { rceeCompletoLegacy, rceeDaCompilareLegacy } from './fixtures';
import {
  CONTROLLI_T1_SEZ_D,
  clearRcee1FieldMeasurements,
  createEmptyRcee1,
  createEmptyRcee1GruppoTermico,
  createRcee1FromLibretto,
  isRcee1Blank,
  rcee1SearchText,
  rcee1ToRow,
} from './model';
import { rcee1Schema } from './schema';

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

const issuer = {
  name: 'CRI.MA. IMPIANTI S.R.L.',
  vat: '17953441007',
  address: 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)',
  phone: '+39 348 3352372',
  email: 'info.crimaimpianti@gmail.com',
};

describe('modello', () => {
  it('un rapporto nuovo non ha id né numero: li assegna il primo salvataggio', () => {
    const r = createEmptyRcee1();
    expect(r.id).toBeUndefined();
    expect(r.rcee_number).toBe('');
    expect(r.tipo_controllo).toBe('periodico');
    expect(r.ubicazione.provincia).toBe('RM');
    expect(r.gruppi_termici).toHaveLength(1);
    expect(r.gruppi_termici[0]).toMatchObject({ sigla: 'GT 1', combustibile: 'Gas naturale (Metano)', evacuazione_fumi: 'Forzata' });
    expect(Object.keys(r.controlli_impianto)).toHaveLength(CONTROLLI_T1_SEZ_D.length);
  });

  it('precompila dal Libretto: caldaie, potenza totale, tipo controllo e responsabile', () => {
    const libretto = {
      id: 'lib-9',
      libretto_number: '9',
      codice_catasto: 'RM-77',
      committente_nome: 'Verdi Srl',
      tipologia_intervento: 'sostituzione_generatore',
      ubicazione: { indirizzo: 'Via Roma', civico: '1', comune: 'Roma', cap: '00100', pdr: '0161999' },
      responsabile: { qualifica: 'amministratore', p_iva: '123' },
      sottosistemi: { trattamento_acqua: 'Filtro' },
      caldaie: [
        { sigla: 'C1', fabbricante: 'Baxi', modello: 'Luna', potenza_termica_utile_kw: '24', combustibile: 'GPL' },
        { potenza_termica_utile_kw: '1,5' },
      ],
    };
    const r = createRcee1FromLibretto(libretto);
    expect(r.id).toBeUndefined();
    expect(r.rcee_number).toBe('');
    expect(r.source_libretto_id).toBe('lib-9');
    expect(r.source_libretto_number).toBe('9');
    expect(r.tipo_controllo).toBe('prima_messa_in_esercizio');
    expect(r.potenza_termica_tot_kw).toBe('25.5');
    expect(r.responsabile).toMatchObject({ qualifica: 'amministratore', ragione_sociale: 'Verdi Srl', p_iva: '123' });
    expect(r.doc_check.libretto_presente).toBe('si');
    expect(r.trattamento_acqua.note_acqua).toBe('Filtro');
    expect(r.gruppi_termici).toHaveLength(2);
    expect(r.gruppi_termici[0]).toMatchObject({ sigla: 'C1', fabbricante: 'Baxi', combustibile: 'GPL' });
    expect(r.gruppi_termici[1].sigla).toBe('GT 2');
    expect(createRcee1FromLibretto({}).gruppi_termici).toHaveLength(1);
  });

  it('"Svuota misure" azzera data, orari, controlli, esito e misure ma non i dati di targa', () => {
    const out = clearRcee1FieldMeasurements(rceeCompletoLegacy());
    expect(out).toMatchObject({ data_controllo: '', ora_arrivo: '', ora_partenza: '', impianto_puo_funzionare: '' });
    expect(Object.values(out.controlli_impianto).every((v) => v === '')).toBe(true);
    expect(out.gruppi_termici[0]).toMatchObject({ temp_fumi_c: '', co_ppm: '', rendimento_conforme: '', fabbricante: 'Vaillant', matricola: 'VA2019112233' });
    expect(out.gruppi_termici[0].id).toBe('rcee1_gt_a1');
    expect(out.responsabile.cognome).toBe('Rossi');
  });

  it('colonne della tabella (sync) con responsabile e location', () => {
    expect(rcee1ToRow(rceeCompletoLegacy())).toEqual({
      rcee_number: '8',
      codice_catasto: 'RM-0012345',
      control_date: '2026-04-15',
      client_name: 'Rossi Mario',
      location: 'Via delle Rose, Tivoli',
    });
    expect(rcee1ToRow(rceeDaCompilareLegacy()).client_name).toBe('Condominio Aurora');
    expect(() => rcee1ToRow({})).not.toThrow();
  });

  it('ricerca per numero, catasto, cliente e comune', () => {
    const text = rcee1SearchText(rceeCompletoLegacy());
    ['8', 'rm-0012345', 'rossi', 'mario', 'tivoli'].forEach((q) => expect(text).toContain(q));
  });

  it('un rapporto senza dati inseriti è "vuoto" (niente bozza)', () => {
    expect(isRcee1Blank(createEmptyRcee1())).toBe(true);
    expect(isRcee1Blank(rceeCompletoLegacy())).toBe(false);
    expect(isRcee1Blank({ ...createEmptyRcee1(), ubicazione: { ...createEmptyRcee1().ubicazione, indirizzo: 'Via X' } })).toBe(false);
    expect(isRcee1Blank(createRcee1FromLibretto({ id: 'l', caldaie: [] }))).toBe(false);
  });
});

describe('schema', () => {
  it('ha tre schede e tutte le sezioni sono visibili', () => {
    expect(schemaTabs(rcee1Schema)).toEqual(['1. Sez. A–C (Impianto)', '2. Sez. D (Controlli)', '3. Sez. E–F (Fumi & Esito)']);
    expect(visibleSections(rcee1Schema, rceeCompletoLegacy()).map((s) => s.id)).toEqual([
      'estremi',
      'immobile',
      'responsabile',
      'documentazione',
      'acqua',
      'controlli',
      'gruppi',
      'esito',
      'bollino',
    ]);
  });

  it('nessun campo è obbligatorio (i campi vuoti si compilano a penna)', () => {
    expect(validateDoc(rcee1Schema, createEmptyRcee1())).toEqual([]);
    expect(buildDefaults(rcee1Schema).tipo_controllo).toBe('periodico');
  });

  it('ogni percorso dati dello schema esiste nel formato già salvato', () => {
    const saved = rceeCompletoLegacy();
    const empty = createEmptyRcee1();
    const rowKeys = Object.keys(createEmptyRcee1GruppoTermico());
    for (const section of rcee1Schema.sections) {
      for (const field of section.fields) {
        const path = field.path || field.id;
        const known = getPath(saved, path) !== undefined || getPath(empty, path) !== undefined;
        expect(known, `percorso sconosciuto nei dati salvati: ${path}`).toBe(true);
        for (const child of field.fields || []) {
          expect(rowKeys, `campo di riga sconosciuto: ${path}.${child.id}`).toContain(child.id);
        }
      }
    }
  });

  it('ogni dato del rapporto si può modificare dal modulo (salvo id, numeri interni e date di sistema)', () => {
    const internal = new Set(['id', 'created_at', 'updated_at', '_localOnly', 'source_libretto_id']);
    const formPaths = new Set(rcee1Schema.sections.flatMap((s) => s.fields.map((f) => f.path || f.id)));
    const missing = [];
    for (const [key, value] of Object.entries(createEmptyRcee1())) {
      if (internal.has(key)) continue;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const sub of Object.keys(value)) if (!formPaths.has(`${key}.${sub}`)) missing.push(`${key}.${sub}`);
      } else if (!formPaths.has(key)) missing.push(key);
    }
    // gruppi_termici è un repeater: i campi di riga
    const repeater = rcee1Schema.sections.flatMap((s) => s.fields).find((f) => f.id === 'gruppi_termici');
    const rowIds = new Set(repeater.fields.map((f) => f.id));
    const rowMissing = Object.keys(createEmptyRcee1GruppoTermico()).filter((k) => !rowIds.has(k) && !['id', 'data_installazione'].includes(k));
    // la ragione sociale è il campo "cliente"; l'indirizzo del responsabile arriva solo dalla rubrica
    // (come nel vecchio modulo) e si conserva nel documento
    expect(missing).toEqual([
      'responsabile.ragione_sociale',
      'responsabile.indirizzo',
      'responsabile.comune',
      'responsabile.provincia',
      'responsabile.cap',
    ]);
    expect(rowMissing).toEqual([]);
  });
});

function Harness({ initial }) {
  const [doc, setDoc] = useState(initial);
  return (
    <>
      <SchemaForm schema={rcee1Schema} doc={doc} onChange={setDoc} />
      <output data-testid="doc">{JSON.stringify(doc)}</output>
    </>
  );
}
const currentDoc = () => JSON.parse(screen.getByTestId('doc').textContent);
const openTab = (name) => fireEvent.click(screen.getByRole('tab', { name }));

describe('modulo di compilazione', () => {
  it('apre un rapporto salvato senza modificarlo', () => {
    const legacy = rceeCompletoLegacy();
    render(<Harness initial={legacy} />);
    expect(screen.getByLabelText('N° Rapporto RCEE Tipo 1').value).toBe('8');
    expect(screen.getByLabelText('Indirizzo impianto').value).toBe('Via delle Rose');
    expect(screen.getByLabelText(/Potenza termica nom\. tot\. max/).value).toBe('25,5');
    expect(screen.getByRole('radio', { name: 'Occupante / Conduttore' }).getAttribute('aria-checked')).toBe('true');
    expect(currentDoc()).toEqual(legacy);
  });

  it('Sezione B: Sì / No / NC', () => {
    render(<Harness initial={rceeCompletoLegacy()} />);
    const group = screen.getByRole('radiogroup', { name: /Libretto di impianto compilato/ });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true', 'false']); // ____, Sì, No, NC
    fireEvent.click(radios[3]);
    expect(currentDoc().doc_check.libretto_compilato).toBe('nc');
  });

  it('i trattamenti dell\'acqua propongono voci ma accettano testo libero', () => {
    const { container } = render(<Harness initial={createEmptyRcee1()} />);
    const input = screen.getByLabelText('Trattamento in riscaldamento');
    const list = container.querySelector(`datalist#${CSS.escape(input.getAttribute('list'))}`);
    expect([...list.querySelectorAll('option')].map((o) => o.value)).toContain('Addolcimento');
    fireEvent.change(input, { target: { value: 'Osmosi' } });
    expect(currentDoc().trattamento_acqua.trattamento_risc).toBe('Osmosi');
  });

  it('la provincia dell\'impianto si scrive in maiuscolo', () => {
    render(<Harness initial={createEmptyRcee1()} />);
    fireEvent.click(screen.getByRole('button', { name: /^Altre informazioni immobile/ }));
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'rm' } });
    expect(currentDoc().ubicazione.provincia).toBe('RM');
  });

  it('cliente della rubrica: una persona si divide in nome e cognome e completa l\'ubicazione', () => {
    const services = {
      loadClients: () => [
        { name: 'Mario Rossi', cf: 'RSSMRA70A01H501Z', address: 'Via Po 1', cap: '00100', city: 'Roma', province: 'RM', phone: '06', email: 'r@x.it' },
        { name: 'Bianchi S.r.l.', vat: '0123', address: 'Via Tevere 9', city: 'Roma' },
      ],
    };
    render(
      <FormServicesContext.Provider value={services}>
        <Harness initial={createEmptyRcee1()} />
      </FormServicesContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Mario Rossi' } });
    let doc = currentDoc();
    expect(doc.responsabile).toMatchObject({
      ragione_sociale: '',
      nome: 'Mario',
      cognome: 'Rossi',
      codice_fiscale: 'RSSMRA70A01H501Z',
      indirizzo: 'Via Po 1',
      telefono: '06',
      email: 'r@x.it',
    });
    // ubicazione vuota -> si completa con l'indirizzo del cliente
    expect(doc.ubicazione).toMatchObject({ indirizzo: 'Via Po 1', cap: '00100', comune: 'Roma' });

    // un'azienda va in ragione sociale e NON sovrascrive un'ubicazione già compilata
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Bianchi S.r.l.' } });
    doc = currentDoc();
    expect(doc.responsabile).toMatchObject({ ragione_sociale: 'Bianchi S.r.l.', nome: '', cognome: '', p_iva: '0123' });
    expect(doc.ubicazione.indirizzo).toBe('Via Po 1');
  });

  it('un nome non in rubrica resta libero e non tocca il resto', () => {
    render(<Harness initial={rceeCompletoLegacy()} />);
    fireEvent.change(screen.getByLabelText(/Ragione Sociale \/ Cliente/), { target: { value: 'Nuova Srl' } });
    const doc = currentDoc();
    expect(doc.responsabile.ragione_sociale).toBe('Nuova Srl');
    expect(doc.responsabile.cognome).toBe('Rossi');
    expect(doc.ubicazione.indirizzo).toBe('Via delle Rose');
  });

  it('Sezione D: tredici controlli Sì / No / NC', () => {
    render(<Harness initial={rceeCompletoLegacy()} />);
    openTab('2. Sez. D (Controlli)');
    expect(screen.getAllByRole('radiogroup')).toHaveLength(CONTROLLI_T1_SEZ_D.length);
    const group = screen.getByRole('radiogroup', { name: /Aperture di ventilazione \/ aerazione libere/ });
    expect(within(group).getAllByRole('radio')[2].getAttribute('aria-checked')).toBe('true'); // No
    fireEvent.click(within(group).getAllByRole('radio')[1]);
    expect(currentDoc().controlli_impianto.aperture_libere).toBe('si');
  });

  it('Sezione E: aggiungere e togliere gruppi termici; l\'ultimo non si toglie', () => {
    render(<Harness initial={createEmptyRcee1()} />);
    openTab('3. Sez. E–F (Fumi & Esito)');
    expect(screen.getAllByLabelText('Fabbricante')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Rimuovi/ }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: '+ Aggiungi GT' }));
    const doc = currentDoc();
    expect(doc.gruppi_termici).toHaveLength(2);
    expect(doc.gruppi_termici[1]).toMatchObject({
      sigla: 'GT 2',
      tipologia_generatore: 'A condensazione',
      combustibile: 'Gas naturale (Metano)',
      evacuazione_fumi: 'Forzata',
      fluido_termovettore: 'Acqua calda',
    });

    fireEvent.change(screen.getAllByLabelText('Fabbricante')[1], { target: { value: 'Baxi' } });
    expect(currentDoc().gruppi_termici[1].fabbricante).toBe('Baxi');
    fireEvent.click(screen.getAllByRole('button', { name: /^Rimuovi/ })[0]);
    expect(currentDoc().gruppi_termici).toHaveLength(1);
    expect(currentDoc().gruppi_termici[0].fabbricante).toBe('Baxi');
  });

  it('modificare una misura conserva id e tutti gli altri dati del gruppo termico', () => {
    const legacy = rceeCompletoLegacy();
    render(<Harness initial={legacy} />);
    openTab('3. Sez. E–F (Fumi & Esito)');
    fireEvent.change(screen.getAllByLabelText('CO fumi secchi (ppm)')[0], { target: { value: '41' } });
    const [first, second] = currentDoc().gruppi_termici;
    expect(first).toEqual({ ...legacy.gruppi_termici[0], co_ppm: '41' });
    expect(second).toEqual(legacy.gruppi_termici[1]);
  });

  it('Sezione F: check-list, esito e data', () => {
    render(<Harness initial={rceeCompletoLegacy()} />);
    openTab('3. Sez. E–F (Fumi & Esito)');
    expect(screen.getByLabelText(/Adozione di valvole termostatiche/).checked).toBe(true);
    fireEvent.click(screen.getByLabelText(/Isolamento della rete/));
    expect(currentDoc().checklist.isolamento_rete).toBe(true);
    fireEvent.change(screen.getByLabelText('Data controllo (vuota = ____)'), { target: { value: '2026-05-01' } });
    expect(currentDoc().data_controllo).toBe('2026-05-01');
    const esito = screen.getByRole('radiogroup', { name: /l’impianto può funzionare/ });
    fireEvent.click(within(esito).getAllByRole('radio')[2]); // No
    expect(currentDoc().impianto_puo_funzionare).toBe('no');
    fireEvent.click(screen.getByRole('button', { name: /^Altre informazioni \(/ }));
    expect(screen.getByLabelText(/Analizzatore di combustione/).value).toBe('Testo 300 S/N 12345');
    expect(screen.getByLabelText(/Rapporto già trasmesso/).checked).toBe(true);
  });
});

/* ---------------- stampa ---------------- */

const printOf = (doc) => {
  const { container } = render(<SchemaPrint schema={rcee1Schema} doc={doc} issuer={issuer} />);
  return { container, text: container.textContent.replace(/\s+/g, ' ') };
};
const checkedLabels = (container) =>
  [...container.querySelectorAll('.pk-box.is-checked')].map((b) => (b.closest('li, tr')?.textContent || '').replace(/\s+/g, ' ').trim());

describe('stampa', () => {
  it('stampa tutti i dati del rapporto salvato, in tre pagine', () => {
    const { container, text } = printOf(rceeCompletoLegacy());
    expect(container.querySelectorAll('.pk-page-break')).toHaveLength(2);
    [
      'Rapporto di controllo di efficienza energetica Tipo 1',
      'N° 8',
      'RM-0012345',
      'Via delle Rose n° 7',
      'Tivoli (RM) 00019',
      'Forzata',
      'Naturale',
      'Sc. B · P. 2 · Int. 5',
      'Fg. 12 · Part. 345 · Sub. 6',
      '01610000123456',
      '25,5 kW',
      'Rossi Mario',
      'RSSMRA70A01H501Z',
      '3331234567 · mario.rossi@example.com',
      'Filtrazione',
      'Addolcimento',
      '18 °f',
      'Addolcitore a sale',
      'Gruppo Termico GT 1 — Vaillant ecoTEC plus 25 · Matricola: VA2019112233 · Anno: 2019',
      'Gruppo Termico GT 2 — Beretta Mynute 24',
      '62,4 °C',
      '97,2 %',
      '38 ppm',
      '1 / 2 / 1',
      '12 Pa',
      'Impianto in buono stato.',
      'Installare valvole termostatiche.',
      '15/04/2026',
      '15/04/2028',
      '09:30 / 10:45',
      'BOL-998877 (€ 12,50)',
      'Testo 300 S/N 12345',
      '31/12/2026',
      'Mario Pimpini',
      'Rossi Mario',
    ].forEach((expected) => expect(text, expected).toContain(expected));
  });

  it('spunta le caselle giuste', () => {
    const { container } = printOf(rceeCompletoLegacy());
    const checked = checkedLabels(container);
    // tipo controllo, qualifica, esito, check-list
    ['Controllo periodico', 'Occupante / Conduttore', 'Adozione di valvole termostatiche', 'Sostituzione di un sistema di regolazione on/off'].forEach((label) =>
      expect(
        checked.some((c) => c.includes(label)),
        label,
      ).toBe(true),
    );
    expect(checked.some((c) => c.includes('Isolamento della rete'))).toBe(false);
    // Sezione B: "Libretto compilato" = No (una sola casella nella riga)
    const rowB = [...container.querySelectorAll('.pk-table tr')].find((r) => r.textContent.includes('compilato in tutte le sue parti'));
    const boxes = [...rowB.querySelectorAll('.pk-box')].map((b) => b.classList.contains('is-checked'));
    expect(boxes).toEqual([false, true, false]);
    // la riga "Valvola di sicurezza" (vuota) resta senza spunte: si barra a penna
    const rowD = [...container.querySelectorAll('.pk-table tr')].find((r) => r.textContent.includes('Valvola di sicurezza alla sovrapressione'));
    expect([...rowD.querySelectorAll('.pk-box.is-checked')]).toHaveLength(0);
  });

  it('un rapporto da compilare in loco stampa righe vuote, senza "undefined" né errori', () => {
    const { container, text } = printOf(rceeDaCompilareLegacy());
    expect(text).not.toMatch(/undefined|null|NaN/);
    expect(text).toContain('Condominio Aurora');
    expect(text).toContain('Gruppo Termico GT 1 — Ariston Clas · Matricola: — · Anno: —');
    expect(container.querySelectorAll('.is-blank').length).toBeGreaterThan(20);
    // data e orari vuoti: spazi da compilare a penna
    expect(text).toContain('____ / ____ / ________');
    // niente spunte sulle sezioni D / esito
    const rowD = [...container.querySelectorAll('.pk-table tr')].find((r) => r.textContent.includes('Dispositivi di sicurezza non manomessi'));
    expect([...rowD.querySelectorAll('.pk-box.is-checked')]).toHaveLength(0);
  });

  it('un rapporto nuovo (tutto vuoto) si stampa senza errori', () => {
    const { text } = printOf(createEmptyRcee1());
    expect(text).not.toMatch(/undefined|null|NaN/);
    expect(text).toContain('Gruppo Termico GT 1');
  });

  it('un gruppo termico per ogni riga, ciascuno col suo riquadro scontrino', () => {
    const { container } = printOf(rceeCompletoLegacy());
    expect(container.textContent).toContain('Spazio per allegare lo scontrino dell’analizzatore di combustione (GT 1)');
    expect(container.textContent).toContain('(GT 2)');
  });

  it('senza dati emittente usa quelli di serie', () => {
    const { container } = render(<SchemaPrint schema={rcee1Schema} doc={rceeCompletoLegacy()} issuer={{}} />);
    expect(container.textContent).toContain('CRI.MA. IMPIANTI S.R.L.');
    expect(container.textContent).toContain('17953441007');
  });
});
