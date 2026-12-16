// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SchemaForm } from '../../core/forms';
import { buildDefaults, getPath, validateDoc, visibleSections } from '../../core/forms/schema';
import { FormServicesContext } from '../../core/forms/services';
import { SchemaPrint } from '../../core/print';
import { collaudoLegacy, i40Legacy, provaGasLegacy } from './fixtures';
import {
  createEmptyVerbale,
  getVerbaleLocationString,
  isVerbaleBlank,
  patchVerbaleFromDico,
  patchVerbaleFromLibretto,
  verbaleSearchText,
  verbaleToRow,
} from './model';
import { verbaliSchema } from './schema';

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
  it('un verbale nuovo non ha id né numero: li assegna il primo salvataggio', () => {
    const v = createEmptyVerbale();
    expect(v.id).toBeUndefined();
    expect(v.verbale_number).toBe('');
    expect(v.tipo).toBe('prova_gas');
    expect(v.same_ubicazione).toBe(true);
    expect(v.prova_gas.norma).toBe('uni_7129');
    expect(v.collaudo.data_fine_lavori).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(createEmptyVerbale('collaudo').tipo).toBe('collaudo');
  });

  it('indirizzo dell\'impianto: del cliente oppure distinto', () => {
    expect(getVerbaleLocationString(provaGasLegacy())).toBe('Via delle Rose n° 7 00019 Tivoli (RM)');
    const same = { ...provaGasLegacy(), same_ubicazione: true };
    expect(getVerbaleLocationString(same)).toBe('Via dei Pini 12 00012 Guidonia Montecelio (RM)');
  });

  it('colonne della tabella (sync) con location', () => {
    expect(verbaleToRow(i40Legacy())).toEqual({
      verbale_number: '13',
      verbale_type: 'allegato_i40',
      verbale_date: '2026-03-07',
      client_name: 'Rossi Mario',
      location: 'Via delle Rose n° 7 00019 Tivoli (RM)',
    });
  });

  it('ricerca per numero, cliente, PDR e comune', () => {
    const text = verbaleSearchText(provaGasLegacy());
    ['12', 'rossi mario', '01610000123456', 'tivoli'].forEach((q) => expect(text).toContain(q));
  });

  it('un verbale senza dati inseriti è "vuoto" (niente bozza)', () => {
    expect(isVerbaleBlank(createEmptyVerbale())).toBe(true);
    expect(isVerbaleBlank(provaGasLegacy())).toBe(false);
    expect(isVerbaleBlank({ ...createEmptyVerbale(), collaudo: { oggetto_lavori: 'x' } })).toBe(false);
  });

  it('importa i dati da un Libretto', () => {
    const libretto = {
      libretto_number: '9',
      committente_nome: 'Verdi Srl',
      ubicazione: { indirizzo: 'Via Roma', civico: '1', comune: 'Roma', cap: '00100', pdr: '0161999' },
      responsabile: { p_iva: '123', telefono: '06' },
      caldaie: [{ potenza_termica_utile_kw: '24' }, { potenza_termica_utile_kw: '1,5' }],
    };
    const out = patchVerbaleFromLibretto(createEmptyVerbale(), libretto);
    expect(out.rif_libretto).toBe('9');
    expect(out.committente.nome).toBe('Verdi Srl');
    expect(out.prova_gas.pdr).toBe('0161999');
    expect(out.i40.portata_termica_kw).toBe('25.5');
    expect(out.collaudo.documenti.libretto_lazio).toBe(true);
    expect(patchVerbaleFromLibretto(createEmptyVerbale(), null)).toMatchObject({ tipo: 'prova_gas' });
  });

  it('importa i dati da una Di.Co.', () => {
    const dico = {
      dico_number: '4',
      date: '2026-01-02',
      client: { name: 'Neri', tax_id: 'NRE', address: 'Via X', city: 'Roma' },
      location: { address: 'Via Y', civico: '3', city: 'Tivoli' },
      relazione_schematica: { pdr: '0161', potenza_kw: '30' },
      norms: 'UNI 7129\nUNI 11137',
      impianto_descrizione: 'Impianto gas',
    };
    const out = patchVerbaleFromDico(createEmptyVerbale(), dico);
    expect(out.rif_dico).toBe('4');
    expect(out.committente.nome).toBe('Neri');
    expect(out.i40.norme_seguite).toBe('UNI 7129; UNI 11137');
    expect(out.i40.dico_data).toBe('2026-01-02');
    expect(out.collaudo.oggetto_lavori).toBe('Impianto gas');
  });
});

describe('schema', () => {
  it('mostra solo le sezioni del tipo scelto', () => {
    const ids = (doc) => visibleSections(verbaliSchema, doc).map((s) => s.id);
    expect(ids(provaGasLegacy())).toEqual(['tipo', 'generali', 'altro', 'prova_gas', 'prova_gas_extra']);
    expect(ids(i40Legacy())).toEqual(['tipo', 'generali', 'altro', 'i40', 'i40_extra']);
    expect(ids(collaudoLegacy())).toEqual([
      'tipo',
      'generali',
      'altro',
      'collaudo',
      'collaudo_prove',
      'collaudo_accettazione',
      'collaudo_extra',
    ]);
  });

  it('i valori predefiniti coincidono con createEmptyVerbale', () => {
    const doc = buildDefaults(verbaliSchema);
    expect(doc.tipo).toBe('prova_gas');
    expect(doc.committente.provincia).toBe('RM');
    expect(doc.verbale_number).toBe('');
  });

  it('nessun campo è obbligatorio (i campi vuoti si compilano a penna)', () => {
    expect(validateDoc(verbaliSchema, createEmptyVerbale())).toEqual([]);
  });

  it('ogni percorso dati dello schema esiste nel formato già salvato', () => {
    const legacy = {
      prova_gas: provaGasLegacy().prova_gas,
      i40: i40Legacy().i40,
      collaudo: collaudoLegacy().collaudo,
    };
    const empty = createEmptyVerbale();
    const paths = verbaliSchema.sections.flatMap((s) => s.fields.map((f) => f.path || f.id));
    for (const path of paths) {
      const known = getPath(legacy, path) !== undefined || getPath(empty, path) !== undefined;
      expect(known, `percorso sconosciuto nei dati salvati: ${path}`).toBe(true);
    }
  });
});

function Harness({ initial }) {
  const [doc, setDoc] = useState(initial);
  return (
    <>
      <SchemaForm schema={verbaliSchema} doc={doc} onChange={setDoc} />
      <output data-testid="doc">{JSON.stringify(doc)}</output>
    </>
  );
}
const currentDoc = () => JSON.parse(screen.getByTestId('doc').textContent);

describe('modulo di compilazione', () => {
  it('apre un verbale salvato senza modificarlo', () => {
    const legacy = provaGasLegacy();
    render(<Harness initial={legacy} />);
    expect(screen.getByLabelText('N° Verbale').value).toBe('12');
    expect(screen.getByLabelText(/Codice PDR/).value).toBe('01610000123456');
    expect(currentDoc()).toEqual(legacy);
  });

  it('cambiare la norma reimposta fluido e pressione', () => {
    render(<Harness initial={{ ...provaGasLegacy(), prova_gas: { ...provaGasLegacy().prova_gas, norma: 'uni_11137' } }} />);
    fireEvent.click(screen.getByRole('radio', { name: /UNI 7129:2015/ }));
    const pg = currentDoc().prova_gas;
    expect(pg).toMatchObject({ norma: 'uni_7129', fluido_prova: 'Aria', pressione_prova: '100 mbar', durata_prova_min: '15' });
    expect(pg.pdr).toBe('01610000123456'); // il resto resta
    fireEvent.click(screen.getByRole('radio', { name: /UNI 11137:2019/ }));
    expect(currentDoc().prova_gas).toMatchObject({
      norma: 'uni_11137',
      fluido_prova: 'Gas di esercizio (Metano — solo UNI 11137)',
      pressione_prova: '20 mbar (pressione esercizio)',
    });
  });

  it('"idoneo temporaneamente" esiste solo per UNI 11137', () => {
    const { unmount } = render(<Harness initial={provaGasLegacy()} />);
    expect(screen.getByRole('radio', { name: /Idoneo temporaneamente/ })).toBeTruthy();
    unmount();
    const nuovo = createEmptyVerbale();
    render(<Harness initial={nuovo} />);
    expect(screen.queryByRole('radio', { name: /Idoneo temporaneamente/ })).toBeNull();
    expect(screen.getByRole('radio', { name: /Positivo — Idoneo/ })).toBeTruthy();
  });

  it('cambiando tipo cambiano le sezioni e i dati dell\'altro tipo restano', () => {
    render(<Harness initial={provaGasLegacy()} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Allegato I/40 (ARERA 40/14)' }));
    expect(screen.getByLabelText('Società di Vendita Gas')).toBeTruthy();
    expect(screen.queryByLabelText(/Fluido di prova/)).toBeNull();
    expect(currentDoc().prova_gas.pdr).toBe('01610000123456');
  });

  it('C.F./P.IVA si scrive in maiuscolo', () => {
    render(<Harness initial={createEmptyVerbale()} />);
    fireEvent.change(screen.getByLabelText('C.F. / P.IVA'), { target: { value: 'rssmra70a01h501z' } });
    expect(currentDoc().committente.p_iva_cf).toBe('RSSMRA70A01H501Z');
  });

  it('il committente scelto dalla rubrica compila i dati con le chiavi del verbale', () => {
    const services = {
      loadClients: () => [
        { name: 'Bianchi Spa', tax_id: '0123', address: 'Via Po 1', cap: '00100', city: 'Roma', phone: '06', email: 'b@x.it' },
      ],
    };
    render(
      <FormServicesContext.Provider value={services}>
        <Harness initial={createEmptyVerbale()} />
      </FormServicesContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText(/Committente/), { target: { value: 'Bianchi Spa' } });
    expect(currentDoc().committente).toMatchObject({
      nome: 'Bianchi Spa',
      p_iva_cf: '0123',
      indirizzo: 'Via Po 1',
      cap: '00100',
      comune: 'Roma',
      provincia: 'RM',
      telefono: '06',
      email: 'b@x.it',
    });
  });

  it('l\'ubicazione distinta compare solo se non coincide col cliente', () => {
    const { unmount } = render(<Harness initial={{ ...createEmptyVerbale() }} />);
    fireEvent.click(screen.getByRole('button', { name: /^Altre info \(/ }));
    expect(screen.queryByLabelText('Via / Piazza impianto')).toBeNull();
    fireEvent.click(screen.getByLabelText(/coincide con l’indirizzo/));
    expect(currentDoc().same_ubicazione).toBe(false);
    expect(screen.getByLabelText('Via / Piazza impianto')).toBeTruthy();
    unmount();
  });

  it('collaudo: prove Sì/No/NC e importo saldo solo con svincolo', () => {
    render(<Harness initial={collaudoLegacy()} />);
    const group = screen.getByRole('radiogroup', { name: /Prova di tenuta idraulica/ });
    fireEvent.click(group.querySelectorAll('[role=radio]')[2]); // No
    expect(currentDoc().collaudo.prove.tenuta_idraulica).toBe('no');
    fireEvent.click(screen.getByRole('button', { name: /Documenti consegnati/ }));
    expect(screen.getByLabelText(/Importo saldo/).value).toBe('2.400,00');
    fireEvent.click(screen.getByLabelText(/Includi autorizzazione svincolo/));
    expect(screen.queryByLabelText(/Importo saldo/)).toBeNull();
  });
});

/* ---------------- stampa ---------------- */

const printText = (doc) => {
  const { container } = render(<SchemaPrint schema={verbaliSchema} doc={doc} issuer={issuer} />);
  return { container, text: container.textContent.replace(/\s+/g, ' ') };
};
const checkedLabels = (container) =>
  [...container.querySelectorAll('.pk-box.is-checked')].map((b) => (b.closest('li, td')?.textContent || '').replace(/\s+/g, ' ').trim());

describe('stampa: Prova di tenuta gas', () => {
  it('riporta tutti i dati del verbale salvato', () => {
    const doc = provaGasLegacy();
    const { text } = printText(doc);
    [
      'Verbale di prova di tenuta impianto gas',
      'N° 12',
      'del 07/03/2026',
      'Rossi Mario',
      'RSSMRA70A01H501Z',
      'Via delle Rose n° 7 00019 Tivoli (RM) (Sc. B · P. 2 · Int. 5)',
      'GPL',
      '01610000123456',
      '18,5 dm³',
      'Di.Co. N° 23 · Libretto N° 15',
      'Gas di esercizio (GPL — solo UNI 11137)',
      '20 mbar (pressione esercizio)',
      '15 min',
      '20 min',
      '21,0 mbar',
      '20,6 mbar',
      '0,4 mbar',
      '0,8 dm³/h',
      'Testo 324',
      'SN-77231 · 15/01/2027',
      'Rilevata piccola perdita al raccordo cucina.',
      'Sostituita guarnizione.',
      'Soglie UNI 11137',
      'Mario Pimpini',
      'CRI.MA. IMPIANTI S.R.L.',
      'REA 1752188',
      'Verbale N° 12',
    ].forEach((expected) => expect(text, expected).toContain(expected));
  });

  it('spunta norma ed esito giusti', () => {
    const { container } = printText(provaGasLegacy());
    const checked = checkedLabels(container);
    expect(checked).toHaveLength(2);
    expect(checked[0]).toContain('UNI 11137:2019');
    expect(checked[1]).toContain('IDONEO TEMPORANEAMENTE');
  });

  it('UNI 7129: criterio della norma e nessun "idoneo temporaneamente"', () => {
    const doc = { ...provaGasLegacy(), prova_gas: { ...provaGasLegacy().prova_gas, norma: 'uni_7129', esito: 'non_idoneo' } };
    const { text, container } = printText(doc);
    expect(text).toContain('Criterio UNI 7129:2015');
    expect(text).not.toContain('IDONEO TEMPORANEAMENTE');
    expect(checkedLabels(container).some((l) => l.includes('NON IDONEO'))).toBe(true);
  });

  it('un verbale vuoto stampa righe da compilare a penna, non "undefined" né "NaN"', () => {
    const { container, text } = printText(createEmptyVerbale());
    expect(container.querySelectorAll('.pk-blank').length).toBeGreaterThan(8);
    expect(text).not.toMatch(/\b(undefined|NaN|null)\b/);
    expect(container.querySelectorAll('.pk-box.is-checked')).toHaveLength(1); // solo la norma UNI 7129 predefinita
  });

  it('è un solo documento A4 compatto con piè di pagina', () => {
    const { container } = printText(provaGasLegacy());
    expect(container.querySelectorAll('.pk-doc')).toHaveLength(1);
    expect(container.querySelector('.pk-doc').classList.contains('pk-compact')).toBe(true);
    expect(container.querySelector('tfoot').textContent).toContain('Prova di tenuta gas');
    expect(container.querySelectorAll('.pk-page-break')).toHaveLength(0);
  });
});

describe('stampa: Allegato I/40', () => {
  it('riporta tutti i dati del verbale salvato', () => {
    const { text } = printText(i40Legacy());
    [
      'Allegato I/40 — Attestazione di corretta esecuzione',
      'N° PR-2026-0098',
      'Acea Energia',
      '01610000987654',
      '28 kW',
      'Rossi Mario',
      'Via delle Rose n° 7 00019 Tivoli (RM) (Sc. B · P. 2 · Int. 5)',
      'Cristina Giacomozzi',
      'Roma (RM)',
      '1752188',
      'UNI 7129:2015',
      'Dichiarazione di Conformità N° 23 del 05/03/2026',
      'Allegata planimetria',
      'Tivoli, 07/03/2026',
      'Delibera ARERA 40/2014/R/gas',
    ].forEach((expected) => expect(text, expected).toContain(expected));
  });

  it('spunta tipologia, opzione, prove finali e allegati giusti', () => {
    const { container } = printText(i40Legacy());
    const checked = checkedLabels(container).join(' | ');
    expect(checked).toContain('Impianto modificato');
    expect(checked).toContain('Opzione A');
    expect(checked).not.toContain('Opzione B');
    expect(checked).toContain('verifiche finali di funzionalità');
    expect(checked).toContain('Riferimento Dichiarazione di Conformità');
    expect(checked).toContain('Relazione con tipologie dei materiali');
    expect(checked).toContain('Riferimento a Dichiarazioni di Conformità precedenti');
    expect(checked).not.toContain('Progetto redatto');
    expect(checked).not.toContain('Di.Ri.');
  });
});

describe('stampa: Collaudo e fine lavori', () => {
  it('riporta tutti i dati del verbale salvato', () => {
    const { text } = printText(collaudoLegacy());
    [
      'Verbale di collaudo e fine lavori',
      'N° 14',
      'Fornitura e posa impianto di climatizzazione',
      'Prev. N° 2026/041 · Di.Co. N° 23 · Libretto N° 15',
      '10/02/2026 → 06/03/2026',
      'Geom. Bianchi',
      'Da completare la rifinitura del pannello.',
      'importo convenuto: € 2.400,00',
      'Garanzia 24 mesi',
      'ACCETTAZIONE CON RISERVE',
    ].forEach((expected) => expect(text, expected).toContain(expected));
  });

  it('prove: una sola casella per riga, vuota se non compilata', () => {
    const { container } = printText(collaudoLegacy());
    const rows = [...container.querySelectorAll('table.pk-table tbody tr')].map((tr) => [
      tr.cells[0].textContent,
      [...tr.querySelectorAll('.pk-box')].map((b) => b.classList.contains('is-checked')),
    ]);
    expect(rows).toHaveLength(6);
    expect(rows[0][1]).toEqual([true, false, false]); // sì
    expect(rows[2][1]).toEqual([false, true, false]); // no
    expect(rows[3][1]).toEqual([false, false, true]); // nc
    expect(rows[4][1]).toEqual([false, false, false]); // non compilata
  });

  it('documenti consegnati e accettazione', () => {
    const { container } = printText(collaudoLegacy());
    const checked = checkedLabels(container).join(' | ');
    expect(checked).toContain('Dichiarazione di Conformità (D.M. 37/08)');
    expect(checked).toContain('Libretto di Impianto');
    expect(checked).not.toContain('Rapporto di Controllo Efficienza');
    expect(checked).toContain('ACCETTAZIONE CON RISERVE');
    expect(checked).not.toContain('ACCETTAZIONE SENZA RISERVE');
  });

  it('senza svincolo saldo non compare la clausola', () => {
    const doc = collaudoLegacy();
    doc.collaudo.svincolo_saldo = false;
    expect(printText(doc).text).not.toContain('saldo finale lavori');
  });
});

describe('stampa: emittente', () => {
  it('usa i dati dell\'emittente del preventivo, con i valori CRI.MA. se mancano', () => {
    const { container } = render(<SchemaPrint schema={verbaliSchema} doc={provaGasLegacy()} issuer={{ name: '', vat: '' }} />);
    expect(container.textContent).toContain('CRI.MA. IMPIANTI S.R.L.');
    expect(container.textContent).toContain('17953441007');
    cleanup();
    const other = render(<SchemaPrint schema={verbaliSchema} doc={provaGasLegacy()} issuer={{ name: 'Altra Srl', vat: '999' }} />);
    expect(other.container.textContent).toContain('Altra Srl');
  });
});

describe('stampa: indirizzo vuoto', () => {
  it('con la sola provincia predefinita lascia la riga da compilare (non "(RM)")', () => {
    const { container, text } = printText(createEmptyVerbale());
    expect(text).not.toContain('(RM)Tipo');
    const ubic = [...container.querySelectorAll('.pk-cell')].find((c) => c.textContent.startsWith('Ubicazione impianto'));
    expect(ubic.querySelector('.pk-blank')).toBeTruthy();
  });
});
