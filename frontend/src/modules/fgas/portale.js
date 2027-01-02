// File XML per l'inserimento massivo su interventi.fgas.it.
// Regole: schema FGAS-ComunicazioneInterventi.xsd 1.05 (interventi.fgas.it/#!/schemi) e
// "Manuale Comunicazione Interventi" cap. 6-13. `problemiInvio` controlla ogni scheda prima del
// portale: chi ha problemi resta fuori dal file.
import { todayIso } from '../../lib/format';
import { COMUNI_ISTAT, GAS_PORTALE } from './datiPortale';
import {
  DESTINAZIONI_USO_PORTALE,
  ESITI_CONTROLLO_PERDITE,
  ORIGINI_GAS_AGGIUNTO,
  TIPOLOGIE_APPARECCHIATURA_FGAS,
  certificatoFinto,
  loadFgasCertDefaults,
  parseKw,
} from './model';

// Via anche i caratteri invisibili (U+3164 e simili) incollati al posto di un campo vuoto
const str = (v) => String(v ?? '').replace(/[\p{Cf}\u115F\u1160\u2800\u3164\uFFA0]/gu, '').trim();
const filled = (v) => str(v) !== '';
const key = (v) => str(v).toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ------------------------------ tabelle ------------------------------- */

const GAS = new Map(
  GAS_PORTALE.split('|').map((item) => {
    const [sigla, gwp] = item.split(':');
    return [key(sigla), { sigla, gwp: Number(gwp) }];
  }),
);
/** Refrigeranti naturali: non sono F-gas, non si comunicano. */
const NATURALI = /^R?(290|600A|717|718|744|1270|170)$/;
const isNaturale = (app) => NATURALI.test(key(app.fluido_frigorigeno));

// 1 refrigerazione, 2 condizionamento, 3 pompa di calore (stesso ordine di TIPOLOGIE_APPARECCHIATURA_FGAS)
const TIPO_APPARECCHIO = Object.fromEntries(['2', '3', '1', '3', '2', '1'].map((code, i) => [TIPOLOGIE_APPARECCHIATURA_FGAS[i], code]));
const TIPO_GAS = { [ORIGINI_GAS_AGGIUNTO[0]]: '1', [ORIGINI_GAS_AGGIUNTO[2]]: '2', [ORIGINI_GAS_AGGIUNTO[1]]: '3' };
const ESITI = ESITI_CONTROLLO_PERDITE.filter((e) => e.id && e.id !== 'non_applicabile').map((e) => ({ value: e.id, label: e.label }));

const nomeComune = (v) =>
  str(v)
    .normalize('NFD')
    .replace(/\p{M}|\(.*?\)/gu, '')
    .toUpperCase()
    .replace(/[^A-Z]+/g, ' ')
    .trim()
    .replace(/\b(SAN|SANT|SANTA|SANTO|S) /g, 'S ');

let comuni = null;
/** Codice ISTAT del comune, o null se il nome non basta a individuarne uno solo. */
export function trovaComune(nome, provincia = '') {
  comuni ??= COMUNI_ISTAT.split('|').map((r) => ({ istat: r.slice(0, 6), sigla: r.slice(6, 8), nome: r.slice(8), chiave: nomeComune(r.slice(8)) }));
  const cerca = nomeComune(nome);
  if (!cerca) return null;
  const prov = str(provincia).toUpperCase();
  const esatti = comuni.filter((c) => c.chiave === cerca);
  const qui = esatti.filter((c) => c.sigla === prov);
  if (qui.length === 1) return qui[0];
  if (esatti.length) return esatti.length === 1 ? esatti[0] : null;
  // "Guidonia" -> Guidonia Montecelio, solo se in provincia è l'unico
  const iniziano = comuni.filter((c) => c.sigla === prov && c.chiave.startsWith(`${cerca} `));
  return iniziano.length === 1 ? iniziano[0] : null;
}

/* -------------------------- codici fiscali ---------------------------- */

const CF_PERSONA = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;
const CF_DISPARI = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23];
const valoreCf = (c) => (/\d/.test(c) ? Number(c) : c.charCodeAt(0) - 65);

export function cfPersonaValido(raw) {
  const cf = key(raw);
  if (!CF_PERSONA.test(cf)) return false;
  const somma = [...cf.slice(0, 15)].reduce((tot, c, i) => tot + (i % 2 ? valoreCf(c) : CF_DISPARI[valoreCf(c)]), 0);
  return String.fromCharCode(65 + (somma % 26)) === cf[15];
}

export function partitaIvaValida(raw) {
  const iva = key(raw);
  if (!/^\d{11}$/.test(iva) || /^0+$/.test(iva)) return false;
  const somma = [...iva].reduce((tot, c, i) => {
    const n = Number(c) * (i % 2 ? 2 : 1);
    return tot + (n > 9 ? n - 9 : n);
  }, 0);
  return somma % 10 === 0;
}

/** Le 3 lettere del codice fiscale per un cognome (o un nome: con 4+ consonanti salta la seconda). */
function sillabaCf(testo, isNome) {
  const lettere = nomeComune(testo).replace(/ /g, '');
  let consonanti = lettere.replace(/[AEIOU]/g, '');
  if (isNome && consonanti.length > 3) consonanti = consonanti[0] + consonanti.slice(2);
  return `${consonanti}${lettere.replace(/[^AEIOU]/g, '')}XXX`.slice(0, 3);
}

/** "Mario Pimpini" / "Pimpini Mario" / "Maria Grazia Rossi": il codice fiscale dice dove finisce il nome. */
export function dividiNome(completo, cf) {
  const parole = str(completo).split(/\s+/);
  for (let i = 1; i < parole.length; i += 1) {
    const a = parole.slice(0, i).join(' ');
    const b = parole.slice(i).join(' ');
    for (const [nome, cognome] of [[a, b], [b, a]]) {
      if (key(cf).startsWith(sillabaCf(cognome, false) + sillabaCf(nome, true))) return { nome, cognome };
    }
  }
  return null;
}

/* ------------------------- lettura della scheda ------------------------ */

const vero = (v) => (certificatoFinto(v) ? '' : str(v));

/** Certificati e tecnico mancanti (o finti) si prendono dai predefiniti del dispositivo. */
export function conCertificati(doc) {
  const base = loadFgasCertDefaults();
  const stesso = !filled(doc.tecnico_nome) || str(doc.tecnico_nome) === str(base.tecnico_nome);
  return {
    ...doc,
    certificato_impresa: vero(doc.certificato_impresa) || base.certificato_impresa,
    tecnico_nome: str(doc.tecnico_nome) || base.tecnico_nome,
    patentino_tecnico: vero(doc.patentino_tecnico) || (stesso ? base.patentino_tecnico : ''),
    tecnico_cf: str(doc.tecnico_cf) || (stesso ? base.tecnico_cf : ''),
  };
}

const codiceOperatore = (op) => key(op.codice_fiscale) || key(op.p_iva);
const denominazione = (op) => str(op.ragione_sociale) || [op.nome, op.cognome].map(str).filter(Boolean).join(' ');

function profilo(op) {
  if (op.profilo) return op.profilo;
  if (/condominio/i.test(op.ragione_sociale || '')) return '4';
  // 8 e 9 iniziali: codici fiscali di associazioni, condomini ed enti, non partite IVA
  if (/^[89]\d{10}$/.test(codiceOperatore(op))) return '4';
  return /^\d{11}$/.test(key(op.p_iva)) || /^\d{11}$/.test(codiceOperatore(op)) ? '3' : '1';
}

/** Indirizzo e civico del sito; il civico scritto in coda all'indirizzo ("Via Po 1") viene staccato. */
function sito(doc) {
  const da = (doc.same_luogo ? doc.operatore : doc.luogo) || {};
  let indirizzo = str(da.indirizzo);
  let civico = str(da.civico);
  if (!civico) {
    const match = indirizzo.match(/^(.*\D)[\s,]+(\d+(?:\s?\/\s?\w+|\s?[a-z])?|s\.?n\.?c\.?)$/i);
    if (match) {
      indirizzo = match[1].replace(/[\s,]+(n[.°]*)?$/i, '').trim();
      civico = match[2];
    }
  }
  return { ...da, indirizzo, civico, comune: trovaComune(da.comune, da.provincia), comuneScritto: str(da.comune) };
}

/** "2019", "12/05/2019" o "2019-05-12" -> elemento data_installazione; null se non si capisce. */
function dataInstallazione(raw) {
  const v = str(raw);
  const it = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const iso = it ? `${it[3]}-${it[2].padStart(2, '0')}-${it[1].padStart(2, '0')}` : v;
  if (dataValida(iso)) return iso > todayIso() ? null : { data: iso };
  if (!/^(19|20)\d{2}$/.test(v) || v > todayIso().slice(0, 4)) return null;
  const anno = Number(v);
  if (anno >= 2016) return { anno: v };
  return { indicativa: anno < 2000 ? '1' : anno < 2010 ? '2' : '3' };
}

function dataValida(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

const CODICE_UNIVOCO = /^\d{2}\*\d{6}\*\d{8}$/;

/** Riparazione anche per le schede vecchie, che avevano un'unica voce "Manutenzione / Riparazione". */
function tipoIntervento(doc, app) {
  if (doc.tipo_intervento === 'controllo_perdite') return 'controllo';
  if (doc.tipo_intervento === 'manutenzione_riparazione') return app.esito_controllo_perdite === 'perdita_riparata' ? 'riparazione' : 'manutenzione';
  return doc.tipo_intervento;
}

/** Matricola -> macchine già in archivio (per codici univoci e doppioni). */
export function indicizzaMatricole(docs) {
  const indice = new Map();
  for (const doc of docs) {
    for (const app of doc.apparecchi || []) {
      const k = key(app.matricola);
      if (k) indice.set(k, [...(indice.get(k) || []), { doc, app }]);
    }
  }
  return indice;
}

const stessaMarca = (a, b) => !filled(a) || !filled(b) || key(a) === key(b);
const altreSchede = (doc, app, indice) =>
  (indice?.get(key(app.matricola)) || []).filter((altra) => altra.doc.id !== doc.id && stessaMarca(altra.app.fabbricante, app.fabbricante));

/** Codice univoco scritto sulla riga, oppure quello già noto per la stessa matricola. */
function codiceUnivoco(doc, app, indice) {
  return str(app.codice_univoco_banca_dati) || altreSchede(doc, app, indice).map((a) => str(a.app.codice_univoco_banca_dati)).find((c) => CODICE_UNIVOCO.test(c)) || '';
}

export const daComunicare = (doc) => (doc.apparecchi || []).filter((app) => !isNaturale(app));

/* ------------------------------ controlli ------------------------------ */

/**
 * Cosa manca perché il portale accetti la scheda.
 * @returns {{ path: string|null, label: string, value?: string, options?: object[], impresa?: boolean }[]}
 *   `impresa`: dato dell'azienda, uguale per tutte le schede (si chiede una volta sola).
 */
export function problemiInvio(raw, indice) {
  const doc = conCertificati(raw);
  const op = doc.operatore || {};
  const out = [];
  const manca = (cond, path, label, value = '', extra = {}) => {
    if (cond) out.push({ path, label, value: str(value), ...extra });
  };
  const apparecchi = daComunicare(doc);
  const stessoTecnico = str(doc.tecnico_nome) === str(loadFgasCertDefaults().tecnico_nome);
  const comune = (path) => ({ impresa: path === 'certificato_impresa' || stessoTecnico });
  const numero = (path, label) => manca(!vero(doc[path]), path, label + (filled(doc[path]) ? ' (numero finto: il portale lo rifiuta)' : ''), doc[path], comune(path));

  numero('certificato_impresa', 'N° certificato F-Gas dell’impresa');
  numero('patentino_tecnico', `N° patentino F-Gas di ${doc.tecnico_nome}`);
  manca(!cfPersonaValido(doc.tecnico_cf), 'tecnico_cf', `Codice fiscale di ${doc.tecnico_nome}${filled(doc.tecnico_cf) ? ' (non valido)' : ''}`, doc.tecnico_cf, comune('tecnico_cf'));
  manca(cfPersonaValido(doc.tecnico_cf) && !dividiNome(doc.tecnico_nome, doc.tecnico_cf), 'tecnico_nome', 'Nome e cognome del tecnico (non corrisponde al codice fiscale)', doc.tecnico_nome, comune('tecnico_nome'));

  if (!apparecchi.length) return [{ path: null, label: 'Nessun F-gas: i refrigeranti naturali (R290, CO₂…) non vanno comunicati' }];

  const data = str(doc.data_intervento);
  manca(!dataValida(data) || data > todayIso(), 'data_intervento', filled(data) ? 'Data intervento (è nel futuro)' : 'Data intervento', data, { type: 'date' });
  const cf = codiceOperatore(op);
  manca(!cfPersonaValido(cf) && !partitaIvaValida(cf), filled(op.codice_fiscale) || !filled(op.p_iva) ? 'operatore.codice_fiscale' : 'operatore.p_iva', `Codice fiscale o P.IVA del cliente${cf ? ' (non valido)' : ''}`, cf);
  manca(!denominazione(op), 'operatore.ragione_sociale', 'Nome o ragione sociale del cliente');
  manca(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(op.email)), 'operatore.email', 'Email del cliente (se non ce l’ha, la vostra)', op.email);

  if (apparecchi.some((app) => !codiceUnivoco(doc, app, indice))) {
    const luogo = sito(doc);
    const da = doc.same_luogo ? 'operatore' : 'luogo';
    manca(!luogo.comune, `${da}.comune`, luogo.comuneScritto ? `Comune: «${luogo.comuneScritto}» non trovato (serve il nome ufficiale, non la frazione)` : 'Comune dell’impianto', luogo.comuneScritto);
    if (!luogo.indirizzo || !luogo.civico) {
      if (doc.same_luogo || !luogo.indirizzo) manca(true, `${da}.indirizzo`, 'Indirizzo con civico (es. Via Po 1, oppure Via Po snc)', doc[da]?.indirizzo);
      else manca(true, 'luogo.civico', 'Civico (snc se non c’è)');
    } else {
      manca(!/\d|^s\.?n\.?c\.?$/i.test(luogo.civico), `${da}.civico`, `Civico: «${luogo.civico}» non è un numero (snc se non c’è)`, luogo.civico);
    }
    manca(!DESTINAZIONI_USO_PORTALE.some((d) => d.value === doc.destinazione_uso), 'destinazione_uso', 'Destinazione d’uso', '', { options: DESTINAZIONI_USO_PORTALE });
  }
  manca(doc.tipo_intervento === 'installazione' && doc.venduta_da_noi && !filled(doc.documento_numero), 'documento_numero', 'Numero fattura di vendita della macchina');

  (doc.apparecchi || []).forEach((app, i) => {
    if (isNaturale(app)) return;
    const tipo = tipoIntervento(doc, app);
    const nome = doc.apparecchi.length > 1 ? `${app.sigla || `Macchina ${i + 1}`}: ` : '';
    const campo = (cond, id, label, extra) => manca(cond, `apparecchi.${i}.${id}`, nome + label, app[id], extra);
    const kgErrati = (id) => filled(app[id]) && (!/\d/.test(app[id]) || parseKw(app[id]) < 0);
    const altre = altreSchede(doc, app, indice);
    const codice = codiceUnivoco(doc, app, indice);
    const circuiti = Number(app.num_circuiti) || 1;

    campo(!filled(app.matricola), 'matricola', 'matricola dell’unità esterna (se non c’è, un numero vostro da scrivere sulla macchina)');
    campo(filled(codice) && !CODICE_UNIVOCO.test(codice), 'codice_univoco_banca_dati', 'codice univoco del portale (es. 01*123456*12345678, vuoto se non c’è)');
    campo(!codice && !filled(app.fabbricante), 'fabbricante', 'marca');
    campo(!GAS.has(key(app.fluido_frigorigeno)), 'fluido_frigorigeno', `gas${filled(app.fluido_frigorigeno) ? ` «${app.fluido_frigorigeno}» non è nell’elenco del portale` : ''}`);
    campo(!(circuiti >= 1 && circuiti <= 9 && Number.isInteger(circuiti)), 'num_circuiti', 'numero circuiti (da 1 a 9)');
    campo(circuiti > 1 && !(Number.isInteger(Number(app.circuito_numero)) && app.circuito_numero >= 1 && app.circuito_numero <= circuiti), 'circuito_numero', `numero del circuito (da 1 a ${circuiti})`);

    if (tipo === 'installazione') {
      campo(!(parseKw(app.kg_presenti) + parseKw(app.kg_aggiunti) > 0) || kgErrati('kg_presenti'), 'kg_presenti', 'kg di gas presenti (da etichetta)');
      // Già trasmessa, oppure scheda più vecchia ancora da inviare: la stessa installazione andrebbe due volte
      const doppia = altre.find((a) => a.doc.tipo_intervento === 'installazione' && str(a.app.circuito_numero) === str(app.circuito_numero) && (a.doc.trasmessa || str(a.doc.created_at) < str(doc.created_at || '9')));
      if (doppia) out.push({ path: null, label: `${nome}matricola ${app.matricola} già installata con la scheda N° ${doppia.doc.scheda_number}: se è un doppione elimina questa` });
    } else {
      const inviata = !codice && altre.find((a) => a.doc.trasmessa);
      if (inviata) campo(true, 'codice_univoco_banca_dati', `codice univoco: la macchina è già sul portale (scheda N° ${inviata.doc.scheda_number})`);
    }
    if (tipo === 'manutenzione' || tipo === 'riparazione') campo(!filled(app.kg_presenti) || kgErrati('kg_presenti'), 'kg_presenti', 'kg di gas presenti (0 se vuota)');
    if (tipo === 'smantellamento') campo(!filled(app.kg_recuperati), 'kg_recuperati', 'kg di gas recuperati (0 se nessuno)');
    else if (tipo !== 'installazione') campo(!dataInstallazione(app.data_installazione), 'data_installazione', 'data o anno di installazione (es. 2019)');
    if (tipo === 'controllo') campo(!ESITI.some((e) => e.value === app.esito_controllo_perdite), 'esito_controllo_perdite', 'esito del controllo', { options: ESITI });
    campo(kgErrati('kg_aggiunti'), 'kg_aggiunti', 'kg di gas aggiunti');
    campo(filled(app.kg_recuperati) && kgErrati('kg_recuperati'), 'kg_recuperati', 'kg di gas recuperati');
    campo(kgErrati('carico_massimo_kg'), 'carico_massimo_kg', 'carico massimo in kg');

    if ((tipo === 'installazione' || tipo === 'manutenzione' || tipo === 'riparazione') && parseKw(app.kg_aggiunti) > 0) {
      const gas = TIPO_GAS[app.origine_gas_aggiunto] || '1';
      campo(gas === '2' && !filled(app.gas_impianto_nome), 'gas_impianto_nome', 'impianto che ha rigenerato il gas (sull’etichetta della bombola)');
      campo(gas !== '1' && filled(app.gas_impianto_nome) && !trovaComune(app.gas_impianto_comune), 'gas_impianto_comune', 'comune dell’impianto che ha trattato il gas');
      campo(gas === '3' && !filled(app.gas_impianto_nome) && !filled(app.modello), 'modello', 'modello (serve per il gas riciclato)');
    }
  });
  return out;
}

/** I dati della scheda che finiscono nel file, sempre correggibili dal riquadro di invio. */
export function campiModifica(raw) {
  const doc = conCertificati(raw);
  const op = doc.operatore || {};
  const da = doc.same_luogo ? 'operatore' : 'luogo';
  const luogo = doc[da] || {};
  const out = [];
  const campo = (path, label, value, extra = {}) => out.push({ path, label, value: str(value), ...extra });
  campo('data_intervento', 'Data intervento', doc.data_intervento, { type: 'date' });
  if (filled(op.ragione_sociale) || !filled(op.cognome)) campo('operatore.ragione_sociale', 'Nome o ragione sociale del cliente', op.ragione_sociale);
  else {
    campo('operatore.nome', 'Nome del cliente', op.nome);
    campo('operatore.cognome', 'Cognome del cliente', op.cognome);
  }
  campo('operatore.codice_fiscale', 'Codice fiscale del cliente', op.codice_fiscale);
  campo('operatore.p_iva', 'P.IVA del cliente', op.p_iva);
  campo('operatore.email', 'Email del cliente', op.email);
  campo(`${da}.indirizzo`, 'Indirizzo impianto', luogo.indirizzo);
  if (!doc.same_luogo) campo('luogo.civico', 'Civico', luogo.civico);
  campo(`${da}.comune`, 'Comune impianto', luogo.comune);
  campo('destinazione_uso', 'Destinazione d’uso', doc.destinazione_uso, { options: DESTINAZIONI_USO_PORTALE });
  (doc.apparecchi || []).forEach((app, i) => {
    if (isNaturale(app)) return;
    const nome = doc.apparecchi.length > 1 ? `${app.sigla || `Macchina ${i + 1}`}: ` : '';
    const riga = (id, label, extra) => campo(`apparecchi.${i}.${id}`, nome + label, app[id], extra);
    riga('tipologia_apparecchiatura', 'tipo macchina', { options: TIPOLOGIE_APPARECCHIATURA_FGAS.map((t) => ({ value: t, label: t })) });
    riga('matricola', 'matricola');
    riga('fabbricante', 'marca');
    riga('modello', 'modello');
    riga('fluido_frigorigeno', 'gas');
    riga('kg_presenti', 'kg di gas presenti');
    riga('kg_aggiunti', 'kg di gas aggiunti');
  });
  campo('certificato_impresa', 'Certificato dell’impresa di questa scheda', doc.certificato_impresa);
  campo('tecnico_nome', 'Tecnico di questa scheda', doc.tecnico_nome);
  campo('patentino_tecnico', 'Patentino di questa scheda', doc.patentino_tecnico);
  campo('tecnico_cf', 'Codice fiscale del tecnico di questa scheda', doc.tecnico_cf);
  return out;
}

/* --------------------------------- XML --------------------------------- */

const ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (v, max = 200) =>
  str(v)
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .slice(0, max)
    .trim()
    .replace(/[&<>"]/g, (c) => ESCAPE[c]);
const el = (nome, valore, max) => (filled(valore) ? `<${nome}>${esc(valore, max)}</${nome}>` : '');
const dec = (n) => String(Math.round(n * 1000) / 1000);

function fgas(app, kg, tipo = '') {
  const gas = GAS.get(key(app.fluido_frigorigeno));
  return `<fgas>${el('tipo', tipo)}<sigla>${esc(gas.sigla, 30)}</sigla><gwp>${gas.gwp}</gwp><qtakg>${dec(kg)}</qtakg><qtaco2>${dec((kg * gas.gwp) / 1000)}</qtaco2></fgas>`;
}

/** Carico massimo: quello scritto, altrimenti etichetta + gas aggiunto in installazione. */
const caricoMassimo = (doc, app) =>
  parseKw(app.carico_massimo_kg) || parseKw(app.kg_presenti) + (doc.tipo_intervento === 'installazione' ? parseKw(app.kg_aggiunti) : 0);

function apparecchiatura(doc, app, indice) {
  const codice = codiceUnivoco(doc, app, indice);
  // Macchina già sul portale: bastano codice e matricola, altri dati diversi dai loro farebbero errore
  if (codice) return `<apparecchiatura><codice_univoco>${codice}</codice_univoco>${el('matricola', app.matricola, 100)}</apparecchiatura>`;
  const luogo = sito(doc);
  const circuiti = Number(app.num_circuiti) || 1;
  const righe = circuiti > 1 ? daComunicare(doc).filter((a) => key(a.matricola) === key(app.matricola)) : [app];
  const carico = righe.filter((a) => caricoMassimo(doc, a) > 0).map((a) => fgas(a, caricoMassimo(doc, a)));
  return [
    `<apparecchiatura tipo="${TIPO_APPARECCHIO[app.tipologia_apparecchiatura] || '2'}" circuiti="${circuiti}">`,
    el('matricola', app.matricola, 100),
    el('marca', app.fabbricante),
    el('modello', app.modello),
    el('rif_catasto', doc.codice_catasto, 100),
    `<localizzazione><dest_uso_edificio>${doc.destinazione_uso}</dest_uso_edificio><comune>${luogo.comune.istat}</comune>`,
    el('indirizzo', luogo.indirizzo, 255),
    el('civico', luogo.civico, 20),
    el('scala', luogo.scala, 10),
    el('interno', luogo.interno, 10),
    '</localizzazione>',
    carico.length ? `<carico_massimo>${carico.join('')}</carico_massimo>` : '',
    '</apparecchiatura>',
  ].join('');
}

function gasAggiunto(app, kg) {
  const tipo = TIPO_GAS[app.origine_gas_aggiunto] || '1';
  let origine = '';
  if (tipo !== '1' && filled(app.gas_impianto_nome)) {
    origine = `${el('nome_impianto', app.gas_impianto_nome)}<comune>${trovaComune(app.gas_impianto_comune).istat}</comune>`;
  } else if (tipo === '3') {
    origine = `<stessa_apparecchiatura>true</stessa_apparecchiatura>${el('marca', app.fabbricante)}${el('modello', app.modello)}`;
  }
  return `<fgas_aggiunto fornito_da_operatore="${Boolean(app.fornito_da_terzi)}">${fgas(app, kg, tipo)}${origine}</fgas_aggiunto>`;
}

const ESITO_SMANTELLAMENTO = [[/rigener/i, '3'], [/ricicl/i, '4'], [/distruz|smalt/i, '5']];

function intervento(doc, app, indice) {
  const tipo = tipoIntervento(doc, app);
  const circuiti = Number(app.num_circuiti) || 1;
  const presenti = parseKw(app.kg_presenti);
  const aggiunti = parseKw(app.kg_aggiunti);
  const recuperati = parseKw(app.kg_recuperati);
  const tecnico = dividiNome(doc.tecnico_nome, doc.tecnico_cf);
  const installata = Object.entries(dataInstallazione(app.data_installazione) || {}).map(([nome, v]) => `<data_installazione>${el(nome, v)}</data_installazione>`)[0];

  const comune = `<data_intervento>${doc.data_intervento}</data_intervento><personale_certificato><identificativo>${key(doc.tecnico_cf)}</identificativo>${el('cognome', tecnico.cognome, 100)}${el('nome', tecnico.nome, 100)}${el('certificato', doc.patentino_tecnico, 50)}</personale_certificato>`;
  const recuperato = recuperati > 0 ? `<fgas_recuperato>${fgas(app, recuperati)}</fgas_recuperato>` : '';
  const quantita = `${aggiunti > 0 ? gasAggiunto(app, aggiunti) : ''}${presenti > 0 ? `<fgas_presente>${fgas(app, presenti)}</fgas_presente>` : ''}${recuperato}`;
  const flags = `gas_aggiunto="${aggiunti > 0}" gas_presente="${presenti > 0}" gas_recuperato="${recuperati > 0}"`;

  let dettaglio;
  if (tipo === 'installazione') {
    // "fattura non disponibile" è la dicitura chiesta dal manuale quando il cliente non la fornisce
    const data = filled(doc.documento_numero) && dataValida(str(doc.documento_data)) ? ` data_fattura="${doc.documento_data}"` : '';
    dettaglio = `<installazione installazione_con_vendita="${Boolean(doc.venduta_da_noi)}" ${flags}>${comune}<riferimento_fiscale riferimento="${esc(doc.documento_numero || 'fattura non disponibile', 30)}"${data}/>${quantita}</installazione>`;
  } else if (tipo === 'controllo') {
    dettaglio = `<controllo>${comune}${installata}<esito>${app.esito_controllo_perdite === 'nessuna_perdita' ? '1' : '2'}</esito></controllo>`;
  } else if (tipo === 'smantellamento') {
    const esito = recuperati > 0 ? ESITO_SMANTELLAMENTO.find(([re]) => re.test(app.destinazione_gas_recuperato || ''))?.[1] || '6' : '';
    dettaglio = `<smantellamento gas_recuperato="${recuperati > 0}">${comune}${recuperato}${el('esito', esito)}</smantellamento>`;
  } else {
    dettaglio = `<${tipo} ${flags}>${comune}${installata}${quantita}</${tipo}>`;
  }

  const carico = circuiti > 1 && caricoMassimo(doc, app) > 0 ? `<carico_massimo>${fgas(app, caricoMassimo(doc, app))}</carico_massimo>` : '';
  return [
    '<intervento>',
    apparecchiatura(doc, app, indice),
    `<circuito ermeticamente_sigillato="${Boolean(app.ermeticamente_sigillata)}" sistema_rilevamento_perdite="${Boolean(app.sistema_rilevamento_perdite)}">${circuiti > 1 ? el('numero', app.circuito_numero) : ''}${carico}</circuito>`,
    el('certificato_impresa', doc.certificato_impresa),
    dettaglio,
    '</intervento>',
  ].join('');
}

/** XML per "Inserimento massivo". Solo schede senza `problemiInvio`; un cliente = una comunicazione. */
export function creaXmlInterventi(docs, indice, adesso = new Date()) {
  const clienti = new Map();
  for (const raw of docs) {
    const doc = conCertificati(raw);
    const cf = codiceOperatore(doc.operatore);
    clienti.set(cf, [...(clienti.get(cf) || []), doc]);
  }
  const due = (n) => String(n).padStart(2, '0');
  const giorno = `${adesso.getFullYear()}-${due(adesso.getMonth() + 1)}-${due(adesso.getDate())}`;
  const ora = [adesso.getHours(), adesso.getMinutes(), adesso.getSeconds()].map(due).join(':');
  const operatori = [...clienti].map(([cf, schede]) => {
    const op = schede[0].operatore;
    const interventi = schede.flatMap((doc) => daComunicare(doc).map((app) => intervento(doc, app, indice)));
    return `<operatore profilo="${profilo(op)}" operatore_con_identificativo_straniero="false"><codice_fiscale>${cf}</codice_fiscale>${el('denominazione', denominazione(op))}${el('email', op.email)}<interventi>${interventi.join('')}</interventi></operatore>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<comunicazione_interventi versione="FGAS-IT-01.05.00" data_creazione_file="${giorno}" ora_creazione_file="${ora}">${operatori.join('\n')}</comunicazione_interventi>\n`;
}

/* ------------------------- risposta del portale ------------------------ */

/**
 * Legge l'XML che il portale restituisce dopo la comunicazione (`lista_app`) o l'archivio interventi.
 * @returns {{ trasmesse: boolean, codici: { codice: string, matricola: string, marca: string }[] }}
 */
export function leggiRispostaPortale(testo) {
  const dom = new DOMParser().parseFromString(testo, 'application/xml');
  if (dom.getElementsByTagName('parsererror').length) throw new Error('il file non è un XML leggibile');
  const figlio = (nodo, nome) => str([...nodo.children].find((c) => c.nodeName === nome)?.textContent);
  const codici = [...dom.querySelectorAll('app, apparecchiatura')]
    .map((nodo) => ({ codice: figlio(nodo, 'codice_univoco'), matricola: figlio(nodo, 'matricola'), marca: figlio(nodo, 'marca') }))
    .filter((c) => CODICE_UNIVOCO.test(c.codice) && c.matricola);
  if (!codici.length) throw new Error('nel file non ci sono codici univoci del portale');
  // Solo `lista_app` conferma l'invio appena fatto: l'archivio contiene anche interventi vecchi
  return { trasmesse: dom.documentElement.nodeName === 'lista_app', codici };
}

/** Modifiche da salvare: codici sulle macchine e, se tutte confermate, scheda trasmessa. */
export function applicaRisposta(docs, { trasmesse, codici }) {
  const patches = [];
  for (const doc of docs) {
    let nuovi = 0;
    const apparecchi = (doc.apparecchi || []).map((app) => {
      const trovato = codici.find((c) => key(c.matricola) === key(app.matricola) && stessaMarca(c.marca, app.fabbricante));
      if (!trovato || app.codice_univoco_banca_dati === trovato.codice) return app;
      nuovi += 1;
      return { ...app, codice_univoco_banca_dati: trovato.codice };
    });
    const confermata =
      trasmesse && doc.esportata_il && !doc.trasmessa &&
      daComunicare(doc).every((app) => codici.some((c) => key(c.matricola) === key(app.matricola) && stessaMarca(c.marca, app.fabbricante)));
    if (!nuovi && !confermata) continue;
    patches.push({ id: doc.id, fields: { ...(nuovi ? { apparecchi } : {}), ...(confermata ? { trasmessa: true, data_trasmissione: todayIso() } : {}) } });
  }
  return patches;
}
