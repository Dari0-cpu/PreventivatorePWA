// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { schedaCompletaLegacy } from './fixtures';
import { createFgasFromLibretto, loadFgasCertDefaults, saveFgasCertDefaults } from './model';
import {
  applicaRisposta,
  cfPersonaValido,
  creaXmlInterventi,
  dividiNome,
  indicizzaMatricole,
  leggiRispostaPortale,
  partitaIvaValida,
  problemiInvio,
  trovaComune,
} from './portale';

const CF = 'RSSMRA80A01H501U';
const libretto = (extra = {}) => ({
  id: 'lib1',
  libretto_number: '4',
  date: '2026-12-10',
  tipologia_intervento: 'nuova_installazione',
  ubicazione: { indirizzo: 'Via Roma', civico: '8', comune: 'Guidonia', provincia: 'RM', destinazione_uso: 'E.1 (1) Abitazioni adibite a residenza' },
  responsabile: { qualifica: 'proprietario', nome: 'Mario', cognome: 'Rossi', codice_fiscale: CF, email: 'mario@example.it' },
  macchine_frigo: [{ sigla: 'GF 1', fabbricante: 'Daikin & Co', modello: 'RXM35', matricola: 'J001', fluido_frigorigeno: 'R32', carica_refrigerante_kg: '0,76', num_circuiti: '1', fluido_utenze: 'Aria' }],
  ...extra,
});
const scheda = (extra = {}) => ({ ...createFgasFromLibretto(libretto()), id: 's1', ...extra });
const percorsi = (doc, indice) => problemiInvio(doc, indice).map((p) => p.path);
const leggi = (xml) => new DOMParser().parseFromString(xml, 'application/xml');
const testo = (dom, sel) => dom.querySelector(sel)?.textContent;

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-02T10:00:00'));
  saveFgasCertDefaults({ certificato_impresa: 'IMP-1', patentino_tecnico: 'PR-2' });
});
afterEach(() => vi.useRealTimers());

describe('codici e comuni', () => {
  it('codice fiscale e partita IVA: controllo della cifra finale', () => {
    expect(cfPersonaValido(CF)).toBe(true);
    expect(cfPersonaValido('RSSMRA80A01H501X')).toBe(false);
    expect(cfPersonaValido(loadFgasCertDefaults().tecnico_cf)).toBe(true);
    expect(partitaIvaValida('17953441007')).toBe(true);
    expect(partitaIvaValida('17953441008')).toBe(false);
    expect(partitaIvaValida('00000000000')).toBe(false);
  });

  it('nome e cognome si dividono col codice fiscale, in qualunque ordine', () => {
    expect(dividiNome('Mario Rossi', CF)).toEqual({ nome: 'Mario', cognome: 'Rossi' });
    expect(dividiNome('Rossi Mario', CF)).toEqual({ nome: 'Mario', cognome: 'Rossi' });
    expect(dividiNome('Luca Verdi', CF)).toBeNull();
  });

  it('comuni: nome esatto, accenti, abbreviazioni, prefisso unico; omonimi solo con la provincia', () => {
    expect(trovaComune('ROMA', 'RM').istat).toBe('058091');
    expect(trovaComune('guidonia', 'RM').istat).toBe('058047');
    expect(trovaComune('S. Angelo Romano', 'RM').istat).toBe(trovaComune("Sant'Angelo Romano", 'RM').istat);
    expect(trovaComune('Latina', 'RM').istat).toBe('059011');
    expect(trovaComune('Castro', 'LE').sigla).toBe('LE');
    expect(trovaComune('Castro', 'RM')).toBeNull();
    expect(trovaComune('Ostia', 'RM')).toBeNull();
    expect(trovaComune('', 'RM')).toBeNull();
  });
});

describe('dal libretto al file', () => {
  it('un libretto completo è subito pronto e diventa XML del portale', () => {
    const doc = scheda();
    expect(problemiInvio(doc)).toEqual([]);
    const xml = creaXmlInterventi([doc], undefined, new Date('2027-01-02T09:05:07'));
    const dom = leggi(xml);
    expect(dom.documentElement.getAttribute('versione')).toBe('FGAS-IT-01.05.00');
    expect(dom.documentElement.getAttribute('ora_creazione_file')).toBe('09:05:07');
    expect(dom.querySelector('comunicazione_interventi > operatore').getAttribute('profilo')).toBe('1');
    expect(testo(dom, 'operatore > codice_fiscale')).toBe(CF);
    expect(testo(dom, 'operatore > denominazione')).toBe('Mario Rossi');
    expect(testo(dom, 'apparecchiatura > marca')).toBe('Daikin & Co');
    expect(testo(dom, 'localizzazione > comune')).toBe('058047');
    expect(testo(dom, 'dest_uso_edificio')).toBe('E.1');
    expect(testo(dom, 'carico_massimo sigla')).toBe('R-32');
    expect(testo(dom, 'fgas_presente qtakg')).toBe('0.76');
    expect(testo(dom, 'fgas_presente qtaco2')).toBe('0.513');
    expect(testo(dom, 'personale_certificato > cognome')).toBe('Pimpini');
    expect(dom.querySelector('riferimento_fiscale').getAttribute('riferimento')).toBe('fattura non disponibile');
    expect(dom.querySelector('installazione').getAttribute('gas_aggiunto')).toBe('false');
  });

  it('più libretti insieme: stesso cliente in una sola comunicazione', () => {
    const altro = { ...createFgasFromLibretto(libretto({ id: 'lib2', macchine_frigo: [{ ...libretto().macchine_frigo[0], matricola: 'J002' }] })), id: 's2' };
    const terzo = { ...createFgasFromLibretto(libretto({ id: 'lib3', responsabile: { ragione_sociale: 'Acme Srl', p_iva: '17953441007', email: 'a@b.it' } })), id: 's3' };
    const dom = leggi(creaXmlInterventi([scheda(), altro, terzo]));
    const operatori = [...dom.querySelectorAll('comunicazione_interventi > operatore')];
    expect(operatori.map((o) => o.querySelectorAll('intervento').length)).toEqual([2, 1]);
    expect(operatori[1].getAttribute('profilo')).toBe('3');
  });

  it('dice esattamente cosa manca', () => {
    const vuoto = { ...createFgasFromLibretto(libretto({ ubicazione: { comune: 'Ostia' }, responsabile: { cognome: 'Rossi' }, macchine_frigo: [{ fluido_frigorigeno: 'R999' }] })), id: 's1' };
    expect(percorsi(vuoto)).toEqual([
      'operatore.codice_fiscale',
      'operatore.email',
      'luogo.comune',
      'luogo.indirizzo',
      'destinazione_uso',
      'apparecchi.0.matricola',
      'apparecchi.0.fabbricante',
      'apparecchi.0.fluido_frigorigeno',
      'apparecchi.0.kg_presenti',
    ]);
  });

  it('i dati dell’impresa si chiedono una volta: il predefinito vale per tutte le schede', () => {
    window.localStorage.clear();
    const doc = scheda({ certificato_impresa: '', patentino_tecnico: '' });
    expect(problemiInvio(doc).map((p) => [p.path, p.impresa])).toEqual([['certificato_impresa', true], ['patentino_tecnico', true]]);
    saveFgasCertDefaults({ certificato_impresa: 'IMP-9', patentino_tecnico: 'PR-9' });
    expect(problemiInvio(doc)).toEqual([]);
    // salvare una scheda vecchia, senza quei dati, non li cancella
    saveFgasCertDefaults({ tecnico_nome: 'Mario Pimpini' });
    expect(loadFgasCertDefaults()).toMatchObject({ certificato_impresa: 'IMP-9', patentino_tecnico: 'PR-9' });
  });

  it('il Terzo Responsabile non diventa il cliente', () => {
    const doc = createFgasFromLibretto(libretto({ committente_nome: 'Condominio Aurora', responsabile: { qualifica: 'terzo_responsabile', ragione_sociale: 'CRI.MA.', p_iva: '17953441007' } }));
    expect(doc.operatore).toMatchObject({ ragione_sociale: 'Condominio Aurora', p_iva: '' });
  });

  it('refrigeranti naturali fuori dal file; più circuiti = una riga per circuito coi kg da scrivere', () => {
    const r290 = { matricola: 'N1', fabbricante: 'X', fluido_frigorigeno: 'R290', carica_refrigerante_kg: '0,5' };
    expect(problemiInvio({ ...createFgasFromLibretto(libretto({ macchine_frigo: [r290] })), id: 'x' })[0].path).toBeNull();
    const misto = { ...createFgasFromLibretto(libretto({ macchine_frigo: [r290, libretto().macchine_frigo[0]] })), id: 'x' };
    expect(problemiInvio(misto)).toEqual([]);
    expect(leggi(creaXmlInterventi([misto])).querySelectorAll('intervento')).toHaveLength(1);

    const due = { ...createFgasFromLibretto(libretto({ macchine_frigo: [{ ...libretto().macchine_frigo[0], num_circuiti: '2', carica_refrigerante_kg: '10' }] })), id: 'x' };
    expect(percorsi(due)).toEqual(['apparecchi.0.kg_presenti', 'apparecchi.1.kg_presenti']);
    due.apparecchi[0].kg_presenti = '6';
    due.apparecchi[1].kg_presenti = '4';
    const dom = leggi(creaXmlInterventi([due]));
    expect([...dom.querySelectorAll('circuito > numero')].map((n) => n.textContent)).toEqual(['1', '2']);
    expect([...dom.querySelector('apparecchiatura > carico_massimo').querySelectorAll('qtakg')].map((n) => n.textContent)).toEqual(['6', '4']);
  });

  it('scheda vecchia: civico staccato dall’indirizzo, riparazione riconosciuta, data di installazione in tre forme', () => {
    const base = { ...schedaCompletaLegacy(), same_luogo: true, destinazione_uso: 'E.5', operatore: { ...schedaCompletaLegacy().operatore, p_iva: '17953441007', indirizzo: 'Via Po, n. 12/A' } };
    const con = (data) => ({ ...base, apparecchi: [{ ...base.apparecchi[0], codice_univoco_banca_dati: '', data_installazione: data, gas_impianto_nome: 'Rigenera Srl', gas_impianto_comune: 'Milano' }] });
    expect(percorsi(con(''))).toEqual(['apparecchi.0.data_installazione']);
    expect(percorsi(con('2030'))).toEqual(['apparecchi.0.data_installazione']);
    const dom = leggi(creaXmlInterventi([con('12/05/2019')]));
    expect(testo(dom, 'localizzazione > indirizzo')).toBe('Via Po');
    expect(testo(dom, 'localizzazione > civico')).toBe('12/A');
    expect(testo(dom, 'riparazione > data_installazione > data')).toBe('2019-05-12');
    expect(testo(dom, 'fgas_aggiunto > comune')).toBe('015146');
    expect(testo(leggi(creaXmlInterventi([con('2019')])), 'data_installazione > anno')).toBe('2019');
    expect(testo(leggi(creaXmlInterventi([con('2012')])), 'data_installazione > indicativa')).toBe('3');
  });
});

describe('dati che il portale rifiuta', () => {
  it('numeri di esempio, civico senza numero, troppi circuiti; i caratteri invisibili contano come vuoto', () => {
    expect(problemiInvio(scheda({ certificato_impresa: 'FGAS-IMP-DEMO-01', patentino_tecnico: 'PR-DEMO-0001' }))).toEqual([]); // valgono i predefiniti veri
    window.localStorage.setItem('crima_fgas_cert_defaults_v1', JSON.stringify({ certificato_impresa: 'FGAS-IMP-DEMO-01', patentino_tecnico: 'PR-DEMO-0001' }));
    expect(percorsi(scheda())).toEqual(['certificato_impresa', 'patentino_tecnico']);
    saveFgasCertDefaults({ certificato_impresa: 'IMP-1', patentino_tecnico: 'PR-2' });
    saveFgasCertDefaults({ patentino_tecnico: 'PR-DEMO-0001' });
    expect(loadFgasCertDefaults().patentino_tecnico).toBe('PR-2');

    const conCivico = (civico) => percorsi(createFgasFromLibretto(libretto({ ubicazione: { ...libretto().ubicazione, civico } })));
    expect(conCivico('SC')).toHaveLength(1);
    expect(conCivico('snc')).toEqual([]);
    expect(conCivico('12/B')).toEqual([]);
    expect(percorsi(scheda({ apparecchi: [{ ...scheda().apparecchi[0], num_circuiti: '10', circuito_numero: '1' }] }))).toEqual(['apparecchi.0.num_circuiti']);

    const vuoto = createFgasFromLibretto(libretto({ codice_catasto: '\u3164' }));
    const xml = creaXmlInterventi([vuoto]);
    expect(xml).not.toMatch(/\u3164|rif_catasto/);
  });
});

describe('doppioni e risposta del portale', () => {
  const risposta = (root = 'lista_app') => `<${root}><app tipo="2"><codice_univoco>01*123456*12345678</codice_univoco><matricola>j-001</matricola><marca>DAIKIN &amp; CO</marca></app></${root}>`;

  it('la stessa installazione non parte due volte', () => {
    const inviata = scheda({ id: 's0', scheda_number: '3', trasmessa: true });
    const [p] = problemiInvio(scheda(), indicizzaMatricole([inviata]));
    expect(p).toMatchObject({ path: null });
    expect(p.label).toContain('scheda N° 3');
  });

  it('macchina già sul portale: serve il codice; letto dal file del portale, basta codice + matricola', () => {
    const inviata = scheda({ id: 's0', scheda_number: '3', esportata_il: '2027-01-01' });
    const [patch] = applicaRisposta([inviata], leggiRispostaPortale(risposta()));
    expect(patch).toMatchObject({ id: 's0', fields: { trasmessa: true, data_trasmissione: '2027-01-02' } });

    const controllo = scheda({ tipo_intervento: 'controllo_perdite' });
    controllo.apparecchi = [{ ...controllo.apparecchi[0], esito_controllo_perdite: 'nessuna_perdita', data_installazione: '2026' }];
    expect(percorsi(controllo, indicizzaMatricole([{ ...inviata, trasmessa: true }]))).toEqual(['apparecchi.0.codice_univoco_banca_dati']);

    const indice = indicizzaMatricole([{ ...inviata, ...patch.fields }]);
    expect(problemiInvio(controllo, indice)).toEqual([]);
    const dom = leggi(creaXmlInterventi([controllo], indice));
    expect([...dom.querySelector('apparecchiatura').children].map((n) => n.nodeName)).toEqual(['codice_univoco', 'matricola']);
    expect(testo(dom, 'controllo > esito')).toBe('1');
  });

  it('l’archivio interventi dà solo i codici; file sbagliati vengono rifiutati', () => {
    const [patch] = applicaRisposta([scheda({ esportata_il: '2027-01-01' })], leggiRispostaPortale(risposta('archivio_interventi')));
    expect(patch.fields.trasmessa).toBeUndefined();
    expect(() => leggiRispostaPortale('ciao')).toThrow(/XML/);
    expect(() => leggiRispostaPortale('<a/>')).toThrow(/codici/);
  });
});
