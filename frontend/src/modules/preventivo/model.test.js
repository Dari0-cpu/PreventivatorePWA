import { describe, expect, it } from 'vitest';
import { nextLocalNumber } from '../../core/numbering';
import {
  computeQuoteTotals,
  updateSection,
  createEmptyQuote,
  createQuoteFromIntervento,
  createQuoteFromNote,
  duplicateQuote,
  hydrateQuote,
  isQuoteBlank,
  parseQuoteFile,
  quoteToRow,
} from './model';
import { preventivoVecchio } from './fixtures';

describe('compatibilità con i preventivi già salvati', () => {
  it('completa i campi mancanti senza toccare id, numero, data e importi', () => {
    const quote = hydrateQuote(preventivoVecchio());

    expect(quote).toMatchObject({ id: 'quote-old-1', quote_number: '20', date: '2025-03-02', doc_title: '', intro_text: '' });
    expect(quote.sections[0]).toMatchObject({ type: 'textual', pricing_mode: 'total', boq_mode: 'metric', amount: '1.250' });
    expect(quote.sections[1].lines[0]).toMatchObject({ id: 'l1', unit: 'a corpo', quantity: 1, code: '' });
    expect(quote.client).toMatchObject({ name: 'Rossi Mario', salutation: 'SPETT.LE', tax_id: '' });
    expect(computeQuoteTotals(quote.sections).total).toBe(1330);
  });

  it('pulisce l\'HTML delle sezioni', () => {
    const old = preventivoVecchio();
    old.sections[0].body = '<p>ok</p><img src=x onerror="alert(1)">';
    expect(hydrateQuote(old).sections[0].body).not.toContain('onerror');
  });

  it('senza sezioni ne crea una vuota', () => {
    expect(hydrateQuote({ id: 'x' }).sections).toHaveLength(1);
  });

  it('il numero continua da quello dei preventivi vecchi', () => {
    expect(nextLocalNumber([preventivoVecchio()], 'quote_number')).toBe('21');
  });
});

describe('documento nuovo', () => {
  it('non ha numero: lo riceve al primo salvataggio', () => {
    expect(createEmptyQuote().quote_number).toBe('');
    expect(isQuoteBlank(createEmptyQuote())).toBe(true);
  });

  it('con un importo o un testo non è più vuoto', () => {
    const quote = createEmptyQuote();
    quote.sections[0].amount = '100';
    expect(isQuoteBlank(quote)).toBe(false);
    expect(isQuoteBlank({ ...createEmptyQuote(), payment_terms: 'Saldo' })).toBe(false);
  });

  it('duplica: nuovo id e numero, data di oggi, contenuto uguale', () => {
    const copy = duplicateQuote(hydrateQuote(preventivoVecchio()));
    expect(copy.id).toBeUndefined();
    expect(copy.quote_number).toBe('');
    expect(copy.created_at).toBeUndefined();
    expect(copy.date).toBe(createEmptyQuote().date);
    expect(copy.client.name).toBe('Rossi Mario');
  });

  it('da una nota: cliente, oggetto e testo', () => {
    const quote = createQuoteFromNote({ title: ' Bagno ', body: 'Rifare scarico', client: { name: 'Verdi' } });
    expect(quote).toMatchObject({ object_title: 'Bagno', client: { name: 'Verdi' } });
    expect(quote.sections[0].body).toContain('Rifare scarico');
  });

  it('da un rapporto di intervento', () => {
    const quote = createQuoteFromIntervento({
      rapporto_number: '4',
      committente: { nome: 'Bianchi', comune: 'Tivoli' },
      difetto_segnalato: 'perdita',
      materiali: [{ descrizione: 'Valvola', quantita: 2 }, { descrizione: '' }],
    });
    expect(quote.client).toMatchObject({ name: 'Bianchi', city: 'Tivoli', province: 'RM' });
    expect(quote.object_title).toContain('N° 4');
    expect(quote.sections[0].body).toContain('Valvola (2 pz)');
  });
});

describe('totali e file', () => {
  it('uno sconto negativo si sottrae', () => {
    const totals = computeQuoteTotals([
      { id: 'a', amount: '1.000' },
      { id: 'b', amount: '-50,00' },
    ]);
    expect(totals.total).toBe(950);
  });

  it('colonne della tabella Supabase come prima', () => {
    expect(quoteToRow(hydrateQuote(preventivoVecchio()))).toEqual({
      quote_number: '20',
      date: '2025-03-02',
      client_name: 'Rossi Mario',
      object_title: 'Rifacimento bagno',
      total: 1330,
    });
  });

  it('importa un .json valido e rifiuta il resto', () => {
    expect(parseQuoteFile(JSON.stringify(preventivoVecchio())).client.name).toBe('Rossi Mario');
    expect(() => parseQuoteFile('{"a":1}')).toThrow();
    expect(() => parseQuoteFile('non json')).toThrow();
  });
});

describe('prezzi unitari (al metro, cadauno)', () => {
  it('restano fuori dal totale e dalle opzioni', () => {
    const totals = computeQuoteTotals([
      { id: 'a', type: 'textual', pricing_mode: 'total', amount: '1000' },
      { id: 'b', type: 'textual', pricing_mode: 'total', amount: '45', price_basis: 'ml' },
      { id: 'c', type: 'textual', pricing_mode: 'total', amount: '300', is_optional: true },
    ]);
    expect(totals.total).toBe(1000);
    expect(totals.optionsTotal).toBe(300);
    expect(totals.unitPriced).toBe(1);
    expect(totals.bySection.b.amount).toBe(45);
  });

  it('updateSection cambia più campi insieme', () => {
    const doc = { sections: [{ id: 's', is_optional: true, price_basis: '' }] };
    const next = updateSection(doc, 's', { is_optional: false, price_basis: 'cad' });
    expect(next.sections[0]).toMatchObject({ is_optional: false, price_basis: 'cad' });
  });
});
