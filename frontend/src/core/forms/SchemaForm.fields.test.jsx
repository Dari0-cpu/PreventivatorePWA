// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SchemaForm } from './SchemaForm';
import { defineSchema } from './schema';
import { FormServicesContext } from './services';

afterEach(cleanup);

function makeServices(overrides = {}) {
  const attachments = {
    add: vi.fn(async (blob, { caption = '' } = {}) => ({ id: `att-${attachments.add.mock.calls.length}`, path: 'u/x.jpg', caption })),
    ingestDataUrl: vi.fn(async (_url, { caption = '' } = {}) => ({ id: 'sig-1', path: 'u/sig-1.png', caption })),
    getObjectUrl: vi.fn(async () => 'blob:fake'),
  };
  return {
    attachments,
    services: {
      getAttachments: () => attachments,
      loadClients: () => [{ name: 'Rossi Srl', vat: '123', address: 'Via Roma 1' }],
      compressImage: vi.fn(async (file) => file),
      ...overrides,
    },
  };
}

function Harness({ schema, initial = {}, services, onDoc }) {
  const [doc, setDoc] = useState(initial);
  const form = (
    <SchemaForm
      schema={schema}
      doc={doc}
      onChange={(next) => {
        setDoc(next);
        onDoc?.(next);
      }}
    />
  );
  return services ? <FormServicesContext.Provider value={services}>{form}</FormServicesContext.Provider> : form;
}

const one = (field) => defineSchema({ id: 't', sections: [{ id: 's', fields: [field] }] });

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:fake');
  URL.revokeObjectURL = vi.fn();
});

describe('repeater', () => {
  const schema = one({
    id: 'materiali',
    type: 'repeater',
    label: 'Materiali',
    itemLabel: 'Materiale',
    addLabel: '+ Materiale',
    max: 3,
    fields: [
      { id: 'desc', type: 'text', label: 'Descrizione' },
      { id: 'qta', type: 'number', label: 'Quantità', default: '1' },
      { id: 'prezzo', type: 'amount', label: 'Prezzo' },
      { id: 'scontoMotivo', type: 'text', label: 'Motivo sconto', when: (row, root) => Number(row.qta) > 1 && root.mostraSconto },
      { id: 'tot', type: 'computed', format: 'money', compute: (row) => Number(row.qta) * Number(String(row.prezzo || 0).replace(',', '.')) },
    ],
  });

  const setup = (initial = {}) => {
    const docs = [];
    render(<Harness schema={schema} initial={initial} onDoc={(d) => docs.push(d)} />);
    return () => docs[docs.length - 1];
  };

  it('aggiunge righe con i valori predefiniti', () => {
    const last = setup();
    expect(screen.getByText('Nessuna riga.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ Materiale' }));
    expect(last().materiali).toEqual([{ qta: '1' }]);
    expect(screen.getByText('Materiale 1')).toBeTruthy();
  });

  it('modifica una sola riga e calcola il totale di riga', () => {
    const last = setup({ materiali: [{ desc: 'A', qta: '2', prezzo: '10' }, { desc: 'B', qta: '1', prezzo: '5' }] });
    const rows = document.querySelectorAll('.sf-repeater-row');
    fireEvent.change(within(rows[1]).getByLabelText('Descrizione'), { target: { value: 'Tubo' } });
    expect(last().materiali).toEqual([
      { desc: 'A', qta: '2', prezzo: '10' },
      { desc: 'Tubo', qta: '1', prezzo: '5' },
    ]);
    expect(within(rows[0]).getByRole('status').textContent).toMatch(/20,00/);
  });

  it('rimuove e sposta le righe', () => {
    const last = setup({ materiali: [{ desc: 'A' }, { desc: 'B' }, { desc: 'C' }] });
    fireEvent.click(screen.getByRole('button', { name: 'Sposta su Materiale 2' }));
    expect(last().materiali.map((r) => r.desc)).toEqual(['B', 'A', 'C']);
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi Materiale 1' }));
    expect(last().materiali.map((r) => r.desc)).toEqual(['A', 'C']);
    expect(screen.getByRole('button', { name: 'Sposta su Materiale 1' }).disabled).toBe(true);
  });

  it('rispetta il massimo di righe', () => {
    setup({ materiali: [{}, {}, {}] });
    expect(screen.queryByRole('button', { name: '+ Materiale' })).toBeNull();
  });

  it('when(riga, documento) vede la riga e il documento intero', () => {
    setup({ mostraSconto: true, materiali: [{ qta: '3' }, { qta: '1' }] });
    expect(screen.getAllByLabelText('Motivo sconto')).toHaveLength(1);
  });
});

describe('computed', () => {
  it('mostra il valore calcolato, formattato, che si aggiorna col documento', () => {
    const schema = defineSchema({
      id: 'c',
      sections: [
        {
          id: 's',
          fields: [
            { id: 'imp', type: 'amount', label: 'Imponibile' },
            { id: 'iva', type: 'computed', label: 'IVA 22%', format: 'money', compute: (d) => Number(d.imp || 0) * 0.22 },
            { id: 'u', type: 'computed', label: 'Unità', unit: 'kg', compute: () => 3 },
            { id: 'rotto', type: 'computed', label: 'Rotto', compute: (d) => d.a.b },
          ],
        },
      ],
    });
    render(<Harness schema={schema} initial={{ imp: '100' }} />);
    const [iva, unit, rotto] = screen.getAllByRole('status');
    expect(iva.textContent).toMatch(/22,00/);
    expect(unit.textContent).toBe('3 kg');
    expect(rotto.textContent).toBe('—');
    fireEvent.change(screen.getByLabelText(/Imponibile/), { target: { value: '1000' } });
    expect(screen.getAllByRole('status')[0].textContent).toMatch(/220,00/);
  });

  it('non scrive nulla nel documento', () => {
    const docs = [];
    const schema = one({ id: 'x', type: 'computed', label: 'X', compute: () => 1 });
    render(<Harness schema={schema} onDoc={(d) => docs.push(d)} />);
    expect(docs).toEqual([]);
  });
});

describe('custom', () => {
  it('passa value/onChange/doc al componente dello schema', () => {
    function Contatore({ field, value, onChange, doc }) {
      return (
        <button type="button" onClick={() => onChange((value || 0) + 1)}>
          {field.id}:{value || 0}:{doc.altro || '-'}
        </button>
      );
    }
    const docs = [];
    render(<Harness schema={one({ id: 'cnt', type: 'custom', component: Contatore })} initial={{ altro: 'z' }} onDoc={(d) => docs.push(d)} />);
    fireEvent.click(screen.getByRole('button', { name: 'cnt:0:z' }));
    expect(docs.at(-1).cnt).toBe(1);
    expect(screen.getByRole('button', { name: 'cnt:1:z' })).toBeTruthy();
  });
});

describe('cliente', () => {
  const schema = one({ id: 'client', type: 'cliente', label: 'Cliente' });

  it('un nome in rubrica compila gli altri dati del cliente', () => {
    const { services } = makeServices();
    const docs = [];
    render(<Harness schema={schema} services={services} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'rossi srl' } });
    expect(docs.at(-1).client).toEqual({ name: 'Rossi Srl', vat: '123', address: 'Via Roma 1' });
  });

  it('un nome nuovo cambia solo il nome e conserva il resto', () => {
    const { services } = makeServices();
    const docs = [];
    render(<Harness schema={schema} services={services} initial={{ client: { name: 'A', phone: '333' } }} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'Verdi' } });
    expect(docs.at(-1).client).toEqual({ name: 'Verdi', phone: '333' });
  });

  it('propone i clienti della rubrica', () => {
    const { services } = makeServices();
    render(<Harness schema={schema} services={services} />);
    expect(document.querySelectorAll('datalist option')).toHaveLength(1);
  });
});

describe('foto', () => {
  const schema = one({ id: 'foto', type: 'foto', label: 'Foto', max: 2 });
  const file = (name = 'a.jpg') => new File(['x'], name, { type: 'image/jpeg' });

  it('comprime, salva come allegato e tiene solo il riferimento', async () => {
    const { services, attachments } = makeServices();
    const docs = [];
    render(<Harness schema={schema} services={services} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByTestId('foto-input'), { target: { files: [file()] } });
    await waitFor(() => expect(docs.length).toBe(1));
    expect(services.compressImage).toHaveBeenCalledTimes(1);
    expect(attachments.add).toHaveBeenCalledTimes(1);
    expect(docs[0].foto).toEqual([{ id: 'att-1', path: 'u/x.jpg', caption: '' }]);
    expect(JSON.stringify(docs[0])).not.toContain('data:');
  });

  it('didascalia e rimozione (il file resta: la versione salvata può usarlo)', async () => {
    const { services, attachments } = makeServices();
    const docs = [];
    const initial = { foto: [{ id: 'a', path: 'u/a.jpg', caption: '' }, { id: 'b', path: 'u/b.jpg', caption: '' }] };
    render(<Harness schema={schema} services={services} initial={initial} onDoc={(d) => docs.push(d)} />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('Didascalia foto 2'), { target: { value: 'Unità esterna' } });
    expect(docs.at(-1).foto[1].caption).toBe('Unità esterna');
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi foto 1' }));
    expect(docs.at(-1).foto.map((p) => p.id)).toEqual(['b']);
    expect(attachments.remove).toBeUndefined();
  });

  it('al massimo `max` foto: oltre il limite sparisce il pulsante', async () => {
    const { services } = makeServices();
    const initial = { foto: [{ id: 'a', path: 'p', caption: '' }, { id: 'b', path: 'q', caption: '' }] };
    render(<Harness schema={schema} services={services} initial={initial} />);
    await act(async () => {});
    expect(screen.queryByRole('button', { name: /Aggiungi foto/ })).toBeNull();
  });

  it('mostra l\'errore se il salvataggio dell\'allegato fallisce', async () => {
    const { services, attachments } = makeServices();
    attachments.add.mockRejectedValueOnce(new Error('Accesso richiesto per salvare allegati.'));
    const docs = [];
    render(<Harness schema={schema} services={services} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByTestId('foto-input'), { target: { files: [file()] } });
    await screen.findByText(/Accesso richiesto/);
    expect(docs).toEqual([]);
  });
});

describe('firma', () => {
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      setTransform() {},
      clearRect() {},
      drawImage() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      stroke() {},
      arc() {},
      fill() {},
    }));
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/png;base64,AAAA');
  });

  const schema = one({ id: 'firmaCliente', type: 'firma', label: 'Firma del cliente' });

  function sign() {
    const canvas = document.querySelector('canvas');
    fireEvent.pointerDown(canvas, { clientX: 5, clientY: 5, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 40, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(canvas, { clientX: 40, clientY: 30, pointerId: 1 });
  }

  it('la firma diventa un allegato e il documento tiene il riferimento', async () => {
    const { services, attachments } = makeServices();
    const docs = [];
    render(<Harness schema={schema} services={services} onDoc={(d) => docs.push(d)} />);
    expect(screen.getByText('Firma del cliente')).toBeTruthy();
    sign();
    await waitFor(() => expect(docs.length).toBe(1));
    expect(attachments.ingestDataUrl).toHaveBeenCalledWith('data:image/png;base64,AAAA', { caption: 'Firma del cliente' });
    expect(docs[0].firmaCliente).toEqual({ id: 'sig-1', path: 'u/sig-1.png', caption: 'Firma del cliente' });
  });

  it('se gli allegati non sono disponibili tiene il data URL (convertito al salvataggio)', async () => {
    const { services, attachments } = makeServices();
    attachments.ingestDataUrl.mockRejectedValueOnce(new Error('no login'));
    const docs = [];
    render(<Harness schema={schema} services={services} onDoc={(d) => docs.push(d)} />);
    sign();
    await waitFor(() => expect(docs.length).toBe(1));
    expect(docs[0].firmaCliente).toBe('data:image/png;base64,AAAA');
  });

  it('"Pulisci" svuota il valore', async () => {
    const { services } = makeServices();
    const docs = [];
    render(<Harness schema={schema} services={services} onDoc={(d) => docs.push(d)} />);
    sign();
    await waitFor(() => expect(docs.length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Pulisci' }));
    await waitFor(() => expect(docs.length).toBe(2));
    expect(docs[1].firmaCliente).toBe('');
  });

  it('una firma già salvata viene caricata dall\'allegato', async () => {
    const { services, attachments } = makeServices();
    render(
      <Harness
        schema={schema}
        services={services}
        initial={{ firmaCliente: { id: 'sig-9', path: 'u/sig-9.png', caption: '' } }}
      />,
    );
    await waitFor(() => expect(attachments.getObjectUrl).toHaveBeenCalledWith({ id: 'sig-9', path: 'u/sig-9.png', caption: '' }));
  });
});

describe('campo di tipo non disponibile', () => {
  it('mostra un avviso invece di rompere la schermata', () => {
    const schema = { id: 'x', sections: [{ id: 's', fields: [{ id: 'a', type: 'boh', label: 'A' }] }] };
    render(<Harness schema={schema} />);
    expect(screen.getByRole('alert').textContent).toMatch(/non disponibile/);
  });
});

describe('estensioni del motore (Fase 3)', () => {
  it('select a chip: una fila di pulsanti, con voce vuota opzionale', () => {
    const schema = one({
      id: 'esito',
      type: 'select',
      display: 'chips',
      label: 'Esito',
      blankLabel: '____ (in loco)',
      options: [{ value: 'ok', label: 'Positivo' }, 'ko'],
    });
    const docs = [];
    render(<Harness schema={schema} initial={{ esito: 'ok' }} onDoc={(d) => docs.push(d)} />);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['____ (in loco)', 'Positivo', 'ko']);
    expect(radios[1].getAttribute('aria-checked')).toBe('true');
    fireEvent.click(radios[2]);
    expect(docs.at(-1).esito).toBe('ko');
    fireEvent.click(screen.getAllByRole('radio')[0]);
    expect(docs.at(-1).esito).toBe('');
  });

  it('options come funzione del documento', () => {
    const schema = defineSchema({
      id: 'o',
      sections: [
        {
          id: 's',
          fields: [
            { id: 'norma', type: 'text', label: 'Norma' },
            { id: 'sel', type: 'select', label: 'Scelta', options: (doc) => (doc.norma === 'x' ? ['solo-x', 'comune'] : ['comune']) },
            { id: 'grp', type: 'checkbox_group', label: 'Gruppo', options: (doc) => (doc.norma === 'x' ? ['g1', 'g2'] : ['g1']) },
          ],
        },
      ],
    });
    render(<Harness schema={schema} initial={{ norma: '' }} />);
    const options = () => [...screen.getByLabelText('Scelta').querySelectorAll('option')].map((o) => o.value);
    expect(options()).toEqual(['', 'comune']);
    expect(screen.queryByLabelText('g2')).toBeNull();
    fireEvent.change(screen.getByLabelText('Norma'), { target: { value: 'x' } });
    expect(options()).toEqual(['', 'solo-x', 'comune']);
    expect(screen.getByLabelText('g2')).toBeTruthy();
  });

  it('select senza voce vuota con allowBlank: false', () => {
    render(<Harness schema={one({ id: 's', type: 'select', label: 'S', allowBlank: false, options: ['a', 'b'] })} initial={{ s: 'a' }} />);
    expect([...screen.getByLabelText('S').querySelectorAll('option')].map((o) => o.value)).toEqual(['a', 'b']);
  });

  it('field.onChange(nextDoc, prevDoc) può aggiornare altri campi', () => {
    const calls = [];
    const schema = one({
      id: 'norma',
      type: 'select',
      label: 'Norma',
      options: ['a', 'b'],
      onChange: (next, prev) => {
        calls.push([prev.norma, next.norma]);
        return { ...next, derivato: `da-${next.norma}` };
      },
    });
    const docs = [];
    render(<Harness schema={schema} initial={{ norma: 'a', altro: 1 }} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByLabelText('Norma'), { target: { value: 'b' } });
    expect(docs.at(-1)).toEqual({ norma: 'b', altro: 1, derivato: 'da-b' });
    expect(calls).toEqual([['a', 'b']]);
  });

  it('onChange che non restituisce nulla lascia la modifica com\'è', () => {
    const schema = one({ id: 'a', type: 'text', label: 'A', onChange: () => undefined });
    const docs = [];
    render(<Harness schema={schema} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByLabelText('A'), { target: { value: 'x' } });
    expect(docs.at(-1)).toEqual({ a: 'x' });
  });

  it('testo in maiuscolo con uppercase: true', () => {
    const docs = [];
    render(<Harness schema={one({ id: 'cf', type: 'text', label: 'CF', uppercase: true })} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByLabelText('CF'), { target: { value: 'abc12' } });
    expect(docs.at(-1).cf).toBe('ABC12');
  });

  it('cliente con map: nome in rubrica -> chiavi del documento, con valori predefiniti', () => {
    const schema = one({
      id: 'comm',
      type: 'cliente',
      label: 'Committente',
      map: { name: 'nome', tax_id: 'cf', city: 'comune', province: 'prov' },
      clientDefaults: { prov: 'RM' },
    });
    const { services } = makeServices({ loadClients: () => [{ name: 'Rossi Srl', tax_id: '123', city: 'Roma' }] });
    const docs = [];
    render(<Harness schema={schema} services={services} initial={{ comm: { nome: '', telefono: '06' } }} onDoc={(d) => docs.push(d)} />);
    fireEvent.change(screen.getByLabelText('Committente'), { target: { value: 'Rossi Srl' } });
    expect(docs.at(-1).comm).toEqual({ nome: 'Rossi Srl', cf: '123', comune: 'Roma', prov: 'RM', telefono: '06' });
    fireEvent.change(screen.getByLabelText('Committente'), { target: { value: 'Altro' } });
    expect(docs.at(-1).comm.nome).toBe('Altro');
    expect(docs.at(-1).comm.cf).toBe('123'); // nome nuovo: il resto resta
  });
});
