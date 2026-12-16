// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SchemaForm } from './SchemaForm';
import { defineSchema, validateDoc } from './schema';

afterEach(cleanup);

function Harness({ schema, initial, onDoc, ...props }) {
  const [doc, setDoc] = useState(initial);
  return (
    <SchemaForm
      schema={schema}
      doc={doc}
      onChange={(next) => {
        setDoc(next);
        onDoc?.(next);
      }}
      {...props}
    />
  );
}

describe('SchemaForm: struttura', () => {
  const schema = defineSchema({
    id: 'demo',
    title: 'Demo',
    sections: [
      { id: 'a', title: 'Anagrafica', tab: 'Dati', fields: [{ id: 'nome', type: 'text', label: 'Nome' }] },
      { id: 'b', title: 'Misure', tab: 'Prove', fields: [{ id: 'kw', type: 'number', label: 'Potenza' }] },
      {
        id: 'c',
        title: 'Extra',
        tab: 'Dati',
        collapsible: true,
        collapsed: true,
        summary: (d) => (d.nome ? `per ${d.nome}` : ''),
        fields: [{ id: 'note', type: 'text', label: 'Nota extra' }],
      },
      {
        id: 'd',
        title: 'Solo se serve',
        tab: 'Dati',
        when: (d) => d.nome === 'Mario',
        fields: [{ id: 'x', type: 'text', label: 'Campo condizionato' }],
      },
    ],
  });

  it('mostra le schede e solo le sezioni della scheda attiva', () => {
    render(<Harness schema={schema} initial={{}} />);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Dati', 'Prove']);
    expect(screen.getByLabelText('Nome')).toBeTruthy();
    expect(screen.queryByLabelText('Potenza')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Prove' }));
    expect(screen.getByLabelText('Potenza')).toBeTruthy();
    expect(screen.queryByLabelText('Nome')).toBeNull();
  });

  it('apre e chiude le sezioni richiudibili (chiusa all\'inizio)', () => {
    render(<Harness schema={schema} initial={{ nome: 'Luca' }} />);
    expect(screen.queryByLabelText('Nota extra')).toBeNull();
    const toggle = screen.getByRole('button', { name: /Extra/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent).toContain('per Luca');

    fireEvent.click(toggle);
    expect(screen.getByLabelText('Nota extra')).toBeTruthy();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(toggle);
    expect(screen.queryByLabelText('Nota extra')).toBeNull();
  });

  it('mostra e nasconde le sezioni con when(doc) mentre si scrive', () => {
    render(<Harness schema={schema} initial={{}} />);
    expect(screen.queryByLabelText('Campo condizionato')).toBeNull();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Mario' } });
    expect(screen.getByLabelText('Campo condizionato')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Luigi' } });
    expect(screen.queryByLabelText('Campo condizionato')).toBeNull();
  });

  it('senza tab non mostra la barra delle schede', () => {
    const flat = defineSchema({
      id: 'f',
      sections: [{ id: 's', title: 'Tutto', fields: [{ id: 'a', type: 'text', label: 'A' }] }],
    });
    render(<Harness schema={flat} initial={{}} />);
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('la scheda può essere pilotata da fuori', () => {
    const onTabChange = vi.fn();
    render(<Harness schema={schema} initial={{}} activeTab="Prove" onTabChange={onTabChange} />);
    expect(screen.getByLabelText('Potenza')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Dati' }));
    expect(onTabChange).toHaveBeenCalledWith('Dati');
  });

  it('mostra gli errori dei campi obbligatori', () => {
    const req = defineSchema({
      id: 'r',
      sections: [{ id: 's', fields: [{ id: 'a', type: 'text', label: 'Cliente', required: true }] }],
    });
    render(<Harness schema={req} initial={{}} errors={validateDoc(req, {})} />);
    expect(screen.getByRole('alert').textContent).toMatch(/obbligatorio/);
  });
});

describe('SchemaForm: campi base', () => {
  const schema = defineSchema({
    id: 'base',
    sections: [
      {
        id: 's',
        fields: [
          { id: 'cliente.nome', type: 'text', label: 'Cliente' },
          { id: 'descr', type: 'textarea', label: 'Descrizione' },
          { id: 'kg', type: 'number', label: 'Gas', unit: 'kg' },
          { id: 'prezzo', type: 'amount', label: 'Prezzo' },
          { id: 'data', type: 'date', label: 'Data' },
          { id: 'ora', type: 'time', label: 'Ora' },
          { id: 'dt', type: 'datetime', label: 'Data e ora' },
          { id: 'tipo', type: 'select', label: 'Tipo', options: ['A', { value: 'b', label: 'Bi' }] },
          { id: 'ok', type: 'checkbox', label: 'Accetto' },
          { id: 'opt', type: 'checkbox_group', label: 'Opzioni', options: ['x', 'y', 'z'] },
          { id: 'esito', type: 'si_no_nc', label: 'Esito' },
        ],
      },
    ],
  });

  const setup = (initial = {}) => {
    const docs = [];
    render(<Harness schema={schema} initial={initial} onDoc={(d) => docs.push(d)} />);
    return () => docs[docs.length - 1];
  };

  it('testo e testo annidato (percorso a punti)', () => {
    const last = setup();
    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'Rossi' } });
    expect(last().cliente).toEqual({ nome: 'Rossi' });
  });

  it('multiriga', () => {
    const last = setup();
    fireEvent.change(screen.getByLabelText('Descrizione'), { target: { value: 'riga 1\nriga 2' } });
    expect(last().descr).toBe('riga 1\nriga 2');
  });

  it('numero tecnico e importo usano la tastiera decimale e salvano il testo scritto', () => {
    const last = setup();
    const kg = screen.getByLabelText('Gas');
    const prezzo = screen.getByLabelText(/Prezzo/);
    expect(kg.getAttribute('inputmode')).toBe('decimal');
    expect(prezzo.getAttribute('inputmode')).toBe('decimal');
    fireEvent.change(kg, { target: { value: '1,250' } });
    fireEvent.change(prezzo, { target: { value: '1.250,50' } });
    expect(last().kg).toBe('1,250');
    expect(last().prezzo).toBe('1.250,50');
  });

  it('importo: anteprima del valore letto', () => {
    setup({ prezzo: '€ 50' });
    expect(screen.getByText(/= .*50,00/)).toBeTruthy();
  });

  it('data, ora e data+ora con pulsante Adesso', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 7, 14, 5));
    try {
      const last = setup();
      const buttons = screen.getAllByRole('button', { name: 'Adesso' });
      expect(buttons).toHaveLength(3);
      buttons.forEach((b) => fireEvent.click(b));
      expect(last().data).toBe('2026-03-07');
      expect(last().ora).toBe('14:05');
      expect(last().dt).toBe('2026-03-07T14:05');
    } finally {
      vi.useRealTimers();
    }
  });

  it('select', () => {
    const last = setup();
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'b' } });
    expect(last().tipo).toBe('b');
  });

  it('checkbox', () => {
    const last = setup();
    fireEvent.click(screen.getByLabelText('Accetto'));
    expect(last().ok).toBe(true);
    fireEvent.click(screen.getByLabelText('Accetto'));
    expect(last().ok).toBe(false);
  });

  it('gruppo di caselle: valori nell\'ordine delle opzioni', () => {
    const last = setup();
    fireEvent.click(screen.getByLabelText('z'));
    fireEvent.click(screen.getByLabelText('x'));
    expect(last().opt).toEqual(['x', 'z']);
    fireEvent.click(screen.getByLabelText('z'));
    expect(last().opt).toEqual(['x']);
  });

  it('si / no / nc con "in loco" vuoto', () => {
    const last = setup();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['____ (in loco)', 'Sì', 'No', 'NC']);
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    expect(last().esito).toBe('no');
    fireEvent.click(screen.getByRole('radio', { name: 'NC' }));
    expect(last().esito).toBe('nc');
    fireEvent.click(screen.getByRole('radio', { name: /in loco/ }));
    expect(last().esito).toBe('');
  });

  it('sola lettura: nessun campo modificabile', () => {
    render(<SchemaForm schema={schema} doc={{ ok: true }} onChange={() => {}} readOnly />);
    expect(screen.getByLabelText('Cliente').readOnly).toBe(true);
    expect(screen.getByLabelText('Accetto').disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Adesso' })).toBeNull();
  });
});

describe('SchemaForm: dettatura', () => {
  it('il pulsante "Detta" compare solo se il browser supporta il riconoscimento vocale', () => {
    const schema = defineSchema({
      id: 'v',
      sections: [{ id: 's', fields: [{ id: 'n', type: 'textarea', label: 'Note' }] }],
    });
    const { unmount } = render(<Harness schema={schema} initial={{}} />);
    expect(screen.queryByRole('button', { name: /Detta/ })).toBeNull();
    unmount();

    class FakeRecognition {
      start() {}
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = FakeRecognition;
    try {
      render(<Harness schema={schema} initial={{}} />);
      expect(screen.getByRole('button', { name: /Detta/ })).toBeTruthy();
    } finally {
      delete window.SpeechRecognition;
    }
  });
});
