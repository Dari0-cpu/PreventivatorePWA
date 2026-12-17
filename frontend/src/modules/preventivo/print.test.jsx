// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { SchemaPrint } from '../../core/print';
import { formatEuro } from '../../core/money';
import { preventivoVecchio } from './fixtures';
import { hydrateQuote } from './model';
import { preventivoSchema } from './schema';

afterEach(cleanup);

const print = (doc) => render(<SchemaPrint schema={preventivoSchema} doc={doc} issuer={doc.issuer} />).container;

describe('stampa del preventivo', () => {
  it('riporta intestazione, destinatario, sezioni, totale, pagamento ed esclusioni col kit', () => {
    const container = print(hydrateQuote(preventivoVecchio()));
    expect(container.querySelectorAll('.pk-doc')).toHaveLength(1);
    const text = container.textContent;
    for (const expected of [
      'PREVENTIVO', 'N° 20', '02/03/2025', 'Rossi Mario', '00012 Guidonia (RM)', 'Rifacimento bagno',
      'IMPIANTO IDRAULICO', 'Posa tubazioni', 'Sifone', '30% all’ordine', 'Opere murarie', 'TOTALE COMPLESSIVO',
    ]) {
      expect(text).toContain(expected);
    }
    expect(text).toContain(formatEuro(1250));
    expect(text).toContain(formatEuro(1330));
  });

  it('destinatario a destra nella testata, sotto numero e data e sopra la riga', () => {
    const container = print(hydrateQuote(preventivoVecchio()));
    const meta = container.querySelector('.pq-header .pq-meta');
    expect(meta.textContent).toMatch(/PREVENTIVO N° 20.*Data: 02\/03\/2025.*SPETT\.LE Rossi Mario.*Via Roma 1.*00012 Guidonia \(RM\)/);
  });

  it('firma per accettazione in fondo', () => {
    const text = print(hydrateQuote(preventivoVecchio())).textContent;
    expect(text).toContain('Per accettazione (data, timbro e firma)');
  });

  it('mostra gli sconti negativi (riga e sezione)', () => {
    const doc = hydrateQuote(preventivoVecchio());
    doc.sections[1].lines.push({ id: 'l2', description: 'Sconto fedeltà', unit_price: '-100' });
    const text = print(doc).textContent;
    expect(text).toContain('Sconto fedeltà');
    expect(text).toContain(formatEuro(-100));
    expect(text).toContain(formatEuro(-20));
  });

  it('computo metrico: quantità x prezzo; elenco prezzi: niente totale', () => {
    const section = { id: 'b', type: 'boq', boq_mode: 'metric', amount_note: '+ IVA', lines: [{ id: 'x', description: 'Tubo', unit: 'ml', quantity: '2,5', unit_price: '10' }] };
    const doc = hydrateQuote({ sections: [section] });
    expect(print(doc).textContent).toContain(formatEuro(25));
    cleanup();
    const unit = hydrateQuote({ sections: [{ ...section, boq_mode: 'unit_prices' }] });
    const text = print(unit).textContent;
    expect(text).toContain('Prezzi unitari espressi + IVA');
    expect(text).not.toContain('Totale computo');
  });

  it('pagamento ed esclusioni vuoti non si stampano', () => {
    const text = print(hydrateQuote({ object_title: 'x' })).textContent;
    expect(text).not.toContain('Modalità di pagamento');
    expect(text).not.toContain('Esclusioni');
    expect(text).not.toContain('TOTALE COMPLESSIVO');
  });
});

describe('stampa: sezione a prezzo unitario', () => {
  it('dice "al metro lineare", mostra €/ml e avvisa sotto il totale', () => {
    const doc = hydrateQuote(preventivoVecchio());
    doc.sections.push({ id: 's3', title: 'CANALINE', type: 'textual', pricing_mode: 'total', body: '<p>Canalina</p>', amount: '45', amount_note: '+ IVA', price_basis: 'ml' });
    const text = print(doc).textContent;
    expect(text).toContain('Prezzo al metro lineare');
    expect(text).toContain(`${formatEuro(45)}/ml`);
    expect(text).toContain(formatEuro(1330)); // il totale non cambia
    expect(text).toContain('non sono compresi nel totale');
  });
});

describe('stampa: voci cadauno', () => {
  it('niente somma delle voci, il prezzo resta su ogni riga', () => {
    const doc = hydrateQuote({ sections: [{ id: 's', title: 'STAFFE', pricing_mode: 'single', amount_note: '+ IVA', price_basis: 'cad', lines: [{ id: 'a', description: 'Staffa A', unit_price: '35' }, { id: 'b', description: 'Staffa B', unit_price: '48' }] }] });
    const text = print(doc).textContent;
    expect(text).toContain(`${formatEuro(35)} cad.`);
    expect(text).not.toContain(formatEuro(83));
  });
});

describe('stampa: blocco firme', () => {
  it('c\'è di default (anche nei preventivi vecchi) e si può togliere', () => {
    const doc = hydrateQuote(preventivoVecchio());
    expect(doc.show_signatures).toBe(true);
    expect(print(doc).textContent).toContain('Per accettazione');
    cleanup();
    expect(print({ ...doc, show_signatures: false }).textContent).not.toContain('Per accettazione');
  });
});
