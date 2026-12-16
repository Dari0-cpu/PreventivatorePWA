// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineSchema } from '../forms/schema';
import { FormServicesContext } from '../forms/services';
import {
  CheckboxGrid,
  DataTable,
  DocHeader,
  FieldGrid,
  NotesBlock,
  PageBreak,
  PhotoGrid,
  PrintDocument,
  PrintSection,
  SchemaPrint,
  SignatureBlock,
  formatClient,
  formatFieldValue,
  sanitizeFileName,
} from './index';

afterEach(cleanup);

const services = {
  getAttachments: () => ({ getObjectUrl: vi.fn(async () => 'blob:fake') }),
};
const withServices = (ui) => <FormServicesContext.Provider value={services}>{ui}</FormServicesContext.Provider>;

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:fake');
  URL.revokeObjectURL = vi.fn();
});

describe('valori di stampa', () => {
  it('formatta importi, date, scelte e cliente', () => {
    expect(formatFieldValue({ type: 'amount' }, '1.250,5')).toMatch(/1\.250,50/);
    expect(formatFieldValue({ type: 'amount' }, '')).toBe('');
    expect(formatFieldValue({ type: 'number', unit: 'kg' }, '1,250')).toBe('1,250 kg');
    expect(formatFieldValue({ type: 'date' }, '2026-03-07')).toBe('07/03/2026');
    expect(formatFieldValue({ type: 'datetime' }, '2026-03-07T14:30')).toBe('07/03/2026 14:30');
    expect(formatFieldValue({ type: 'select', options: [{ value: 'a', label: 'Alfa' }] }, 'a')).toBe('Alfa');
    expect(formatFieldValue({ type: 'si_no_nc' }, 'nc')).toBe('NC');
    expect(formatFieldValue({ type: 'si_no_nc' }, '')).toBe('');
    expect(formatFieldValue({ type: 'checkbox_group', options: ['x', 'y'] }, ['x', 'y'])).toBe('x, y');
    expect(formatFieldValue({ type: 'text', print: { format: (v) => v.toUpperCase() } }, 'ciao')).toBe('CIAO');
    expect(formatFieldValue({ type: 'computed', format: 'money', compute: (d) => d.a * 2 }, undefined, { a: 5 })).toMatch(/10,00/);
  });

  it('formatClient e sanitizeFileName', () => {
    expect(formatClient({ name: 'Rossi', address: 'Via Roma 1', zip: '00100', city: 'Roma', vat: '123' })).toBe(
      'Rossi\nVia Roma 1\n00100 Roma\nP.IVA 123',
    );
    expect(sanitizeFileName('Preventivo 12/2026 - Rossi: "Srl"')).toBe('Preventivo_12-2026_-_Rossi-_-Srl');
    expect(sanitizeFileName('///')).toBe('Documento');
  });
});

describe('mattoncini', () => {
  it('PrintDocument: intestazione e piè di pagina nelle sezioni ripetute dal browser', () => {
    const { container } = render(
      <PrintDocument runningHeader={<span>HEAD</span>} runningFooter={<span>FOOT</span>}>
        <p>corpo</p>
      </PrintDocument>,
    );
    expect(container.querySelector('table.pk-flow > thead')?.textContent).toBe('HEAD');
    expect(container.querySelector('table.pk-flow > tfoot')?.textContent).toBe('FOOT');
    expect(container.querySelector('table.pk-flow > tbody')?.textContent).toBe('corpo');
    expect(container.querySelector('.pk-doc')).toBeTruthy();
  });

  it('PrintDocument senza intestazione/piè non crea thead/tfoot', () => {
    const { container } = render(<PrintDocument>x</PrintDocument>);
    expect(container.querySelector('thead')).toBeNull();
    expect(container.querySelector('tfoot')).toBeNull();
  });

  it('DocHeader: emittente, titolo, numero e data', () => {
    render(<DocHeader title="Verbale" number="003/2026" date="2026-03-07" issuer={{ name: 'CRI.MA.', vat: '123', phone: '06' }} />);
    expect(screen.getByRole('heading', { name: 'Verbale' })).toBeTruthy();
    expect(screen.getByText('CRI.MA.')).toBeTruthy();
    expect(screen.getByText(/N° 003\/2026/)).toBeTruthy();
    expect(screen.getByText(/del 07\/03\/2026/)).toBeTruthy();
    expect(screen.getByText(/P\.IVA 123/)).toBeTruthy();
  });

  it('FieldGrid: larghezze su 12 colonne e riga bianca per i valori vuoti', () => {
    const { container } = render(
      <FieldGrid
        items={[
          { label: 'A', value: 'uno', width: 1 / 3 },
          { label: 'B', value: '', width: 1 / 2 },
          { label: 'C', value: 'tre' },
        ]}
      />,
    );
    const cells = container.querySelectorAll('.pk-cell');
    expect(cells[0].style.gridColumn).toBe('span 4');
    expect(cells[1].style.gridColumn).toBe('span 6');
    expect(cells[2].style.gridColumn).toBe('span 12');
    expect(cells[1].querySelector('.pk-blank')).toBeTruthy();
  });

  it('FieldGrid: hideEmpty nasconde i vuoti', () => {
    render(<FieldGrid hideEmpty items={[{ label: 'Pieno', value: 'x' }, { label: 'Vuoto', value: '' }]} />);
    expect(screen.getByText('Pieno')).toBeTruthy();
    expect(screen.queryByText('Vuoto')).toBeNull();
  });

  it('CheckboxGrid: caselle spuntate e non', () => {
    render(<CheckboxGrid title="Opzioni" items={[{ label: 'A', checked: true }, { label: 'B', checked: false }]} />);
    const boxes = screen.getAllByRole('img');
    expect(boxes.map((b) => b.getAttribute('aria-label'))).toEqual(['Spuntato', 'Non spuntato']);
    expect(boxes[0].className).toContain('is-checked');
  });

  it('DataTable: colonne, righe, render custom e righe vuote da compilare', () => {
    const { container } = render(
      <DataTable
        columns={[
          { id: 'd', label: 'Descrizione' },
          { id: 'q', label: 'Q.tà', align: 'right', render: (row) => `${row.q} pz` },
        ]}
        rows={[{ d: 'Tubo', q: 2 }]}
        minRows={3}
      />,
    );
    expect(container.querySelectorAll('thead th')).toHaveLength(2);
    expect(screen.getByText('2 pz')).toBeTruthy();
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(container.querySelectorAll('.pk-table-blank')).toHaveLength(2);
  });

  it('DataTable: testo per tabella vuota', () => {
    render(<DataTable columns={[{ id: 'a', label: 'A' }]} rows={[]} emptyText="Nessun materiale" />);
    expect(screen.getByText('Nessun materiale')).toBeTruthy();
  });

  it('SignatureBlock: etichetta, nome e immagine dell\'allegato', async () => {
    render(
      withServices(
        <SignatureBlock
          items={[
            { label: 'Il tecnico', image: { id: 'a', path: 'u/a.png' }, name: 'Mario Bianchi' },
            { label: 'Il cliente', image: null, date: '2026-03-07' },
          ]}
        />,
      ),
    );
    expect(screen.getByText('Il tecnico')).toBeTruthy();
    expect(screen.getByText('Mario Bianchi')).toBeTruthy();
    expect(screen.getByText('07/03/2026')).toBeTruthy();
    await waitFor(() => expect(screen.getByAltText('Il tecnico').getAttribute('src')).toBe('blob:fake'));
    expect(screen.queryByAltText('Il cliente')).toBeNull();
  });

  it('NotesBlock: testo con a capo, riga vuota se manca e HTML sanificato', () => {
    const { container, rerender } = render(<NotesBlock title="Note" text={'riga 1\nriga 2'} />);
    expect(container.querySelector('.pk-pre').textContent).toBe('riga 1\nriga 2');
    rerender(<NotesBlock title="Note" text="" />);
    expect(container.querySelector('.pk-blank')).toBeTruthy();
    rerender(<NotesBlock html={'<p>ok</p><img src=x onerror="alert(1)"><script>alert(2)</script>'} />);
    expect(container.querySelector('p').textContent).toBe('ok');
    expect(container.innerHTML).not.toContain('onerror');
    expect(container.innerHTML).not.toContain('<script');
  });

  it('PhotoGrid: foto con didascalia', async () => {
    render(withServices(<PhotoGrid title="Foto" photos={[{ id: 'a', path: 'u/a.jpg', caption: 'Unità esterna' }]} />));
    expect(screen.getByText('Unità esterna')).toBeTruthy();
    await waitFor(() => expect(screen.getByAltText('Unità esterna').getAttribute('src')).toBe('blob:fake'));
  });

  it('PageBreak e PrintSection', () => {
    const { container } = render(
      <PrintSection title="Dati" keepTogether>
        <PageBreak />
      </PrintSection>,
    );
    expect(screen.getByRole('heading', { name: 'Dati' })).toBeTruthy();
    expect(container.querySelector('.pk-avoid-break')).toBeTruthy();
    expect(container.querySelector('.pk-page-break')).toBeTruthy();
  });
});

describe('SchemaPrint', () => {
  const issuer = { name: 'CRI.MA. IMPIANTI', address: 'Via Roma 1', vat: '123', phone: '06 1234' };

  const schema = defineSchema({
    id: 'verbali',
    title: 'Verbale di prova',
    print: { numberPath: 'numero', datePath: 'data' },
    sections: [
      {
        id: 'dati',
        title: 'Dati generali',
        fields: [
          { id: 'cliente', type: 'cliente', label: 'Cliente' },
          { id: 'tecnico', type: 'text', label: 'Tecnico', print: { width: 1 / 3 } },
          { id: 'potenza', type: 'number', label: 'Potenza', unit: 'kW' },
          { id: 'importo', type: 'amount', label: 'Importo' },
          { id: 'segreto', type: 'text', label: 'Campo riservato', print: { hidden: true } },
        ],
      },
      {
        id: 'prove',
        title: 'Prove',
        fields: [
          { id: 'tenuta', type: 'si_no_nc', label: 'Prova di tenuta' },
          { id: 'ok', type: 'checkbox', label: 'Impianto conforme' },
          { id: 'opt', type: 'checkbox_group', label: 'Dotazioni', options: ['Valvola', 'Filtro', 'Pompa'] },
          { id: 'note', type: 'textarea', label: 'Osservazioni' },
        ],
      },
      {
        id: 'mat',
        title: 'Materiali',
        fields: [
          {
            id: 'materiali',
            type: 'repeater',
            label: 'Materiali usati',
            fields: [
              { id: 'desc', type: 'text', label: 'Descrizione' },
              { id: 'q', type: 'number', label: 'Q.tà' },
              { id: 'p', type: 'amount', label: 'Prezzo' },
              { id: 'tot', type: 'computed', label: 'Totale', format: 'money', compute: (row) => Number(row.q) * Number(row.p) },
            ],
          },
        ],
      },
      {
        id: 'extra',
        title: 'Extra',
        when: (d) => d.mostraExtra,
        fields: [{ id: 'x', type: 'text', label: 'Dato extra' }],
      },
      {
        id: 'firme',
        title: 'Firme',
        fields: [
          { id: 'firmaT', type: 'firma', label: 'Il tecnico' },
          { id: 'firmaC', type: 'firma', label: 'Il cliente' },
        ],
      },
    ],
  });

  const doc = {
    numero: '003/2026',
    data: '2026-03-07',
    cliente: { name: 'Rossi Srl', address: 'Via Po 2' },
    tecnico: 'Mario',
    potenza: '24',
    importo: '1.250',
    segreto: 'NON STAMPARE',
    tenuta: 'si',
    ok: true,
    opt: ['Filtro'],
    note: 'Tutto regolare.\nNessuna perdita.',
    materiali: [{ desc: 'Tubo rame', q: '2', p: '10' }],
  };

  const renderPrint = (d = doc, s = schema) => render(withServices(<SchemaPrint schema={s} doc={d} issuer={issuer} />));

  it('stampa testata, sezioni e valori dallo schema', () => {
    const { container } = renderPrint();
    expect(screen.getByRole('heading', { level: 1, name: 'Verbale di prova' })).toBeTruthy();
    expect(screen.getAllByText(/N° 003\/2026/).length).toBeGreaterThan(0);
    expect(screen.getByText(/del 07\/03\/2026/)).toBeTruthy();
    expect(screen.getByText('Dati generali')).toBeTruthy();
    expect(screen.getByText('Mario')).toBeTruthy();
    expect(screen.getByText('24 kW')).toBeTruthy();
    expect(screen.getByText(/1\.250,00/)).toBeTruthy();
    expect(container.querySelector('.pk-value').textContent).toContain('Rossi Srl');
    expect(screen.getByText('Sì')).toBeTruthy();
    expect(screen.getByText(/Tutto regolare\./).textContent).toBe('Tutto regolare.\nNessuna perdita.');
  });

  it('nasconde i campi con print.hidden', () => {
    renderPrint();
    expect(screen.queryByText('Campo riservato')).toBeNull();
    expect(screen.queryByText('NON STAMPARE')).toBeNull();
  });

  it('caselle: singola e gruppo con le voci spuntate', () => {
    renderPrint();
    const boxes = screen.getAllByRole('img').map((b) => [b.parentElement.textContent, b.className.includes('is-checked')]);
    expect(boxes).toEqual(
      expect.arrayContaining([
        ['Impianto conforme', true],
        ['Valvola', false],
        ['Filtro', true],
        ['Pompa', false],
      ]),
    );
  });

  it('righe ripetibili diventano una tabella con totale calcolato', () => {
    const { container } = renderPrint();
    const table = container.querySelector('table.pk-table');
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Descrizione', 'Q.tà', 'Prezzo', 'Totale']);
    expect(within(table).getByText('Tubo rame')).toBeTruthy();
    expect(within(table).getByText(/20,00/)).toBeTruthy();
  });

  it('un campo nuovo nello schema compare in stampa senza altro lavoro', () => {
    const extended = defineSchema({
      ...schema,
      sections: schema.sections.map((s) =>
        s.id === 'dati' ? { ...s, fields: [...s.fields, { id: 'matricola', type: 'text', label: 'Matricola' }] } : s,
      ),
    });
    renderPrint({ ...doc, matricola: 'SN-998' }, extended);
    expect(screen.getByText('Matricola')).toBeTruthy();
    expect(screen.getByText('SN-998')).toBeTruthy();
  });

  it('i campi vuoti lasciano una riga da compilare, o spariscono con hideEmpty', () => {
    const { container, unmount } = renderPrint({ ...doc, tecnico: '' });
    expect(screen.getByText('Tecnico')).toBeTruthy();
    expect(container.querySelectorAll('.pk-blank').length).toBeGreaterThan(0);
    unmount();

    const hidden = defineSchema({ ...schema, print: { ...schema.print, hideEmpty: true } });
    renderPrint({ ...doc, tecnico: '' }, hidden);
    expect(screen.queryByText('Tecnico')).toBeNull();
  });

  it('rispetta when(doc) delle sezioni', () => {
    const { unmount } = renderPrint();
    expect(screen.queryByText('Dato extra')).toBeNull();
    unmount();
    renderPrint({ ...doc, mostraExtra: true, x: 'sì' });
    expect(screen.getByText('Dato extra')).toBeTruthy();
  });

  it('firme affiancate in un solo blocco', () => {
    const { container } = renderPrint();
    expect(container.querySelectorAll('.pk-signatures')).toHaveLength(1);
    expect(screen.getByText('Il tecnico')).toBeTruthy();
    expect(screen.getByText('Il cliente')).toBeTruthy();
  });

  it('intestazione e piè di pagina correnti con i dati dell\'emittente', () => {
    const { container } = renderPrint();
    expect(container.querySelector('thead').textContent).toContain('CRI.MA. IMPIANTI');
    expect(container.querySelector('thead').textContent).toContain('Verbale di prova N° 003/2026');
    expect(container.querySelector('tfoot').textContent).toContain('P.IVA 123');
    expect(container.querySelector('tfoot').textContent).toContain('06 1234');
  });

  it('layout personalizzato: riceve schema, doc ed emittente', () => {
    function Custom({ schema: s, doc: d, issuer: i }) {
      return (
        <PrintDocument>
          <DocHeader title={`Modello ufficiale ${s.id}`} issuer={i} />
          <FieldGrid items={[{ label: 'Tecnico', value: d.tecnico }]} />
        </PrintDocument>
      );
    }
    const custom = defineSchema({ ...schema, print: { layout: Custom } });
    renderPrint(doc, custom);
    expect(screen.getByRole('heading', { name: 'Modello ufficiale verbali' })).toBeTruthy();
    expect(screen.getByText('Mario')).toBeTruthy();
    expect(screen.queryByText('Dati generali')).toBeNull();
  });

  it('un campo custom si stampa con print.render', () => {
    const withCustom = defineSchema({
      id: 'c',
      sections: [
        {
          id: 's',
          title: 'Disegno',
          fields: [
            { id: 'cad', type: 'custom', component: () => null, print: { render: (d) => <p>CAD: {d.cad?.nome}</p> } },
            { id: 'senza', type: 'custom', component: () => null },
          ],
        },
      ],
    });
    renderPrint({ cad: { nome: 'pianta' } }, withCustom);
    expect(screen.getByText('CAD: pianta')).toBeTruthy();
  });
});
