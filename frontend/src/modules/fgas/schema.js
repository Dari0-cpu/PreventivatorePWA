import { defineSchema } from '../../core/forms/schema';
import { todayIso } from '../../lib/format';
import {
  CAUSE_PERDITA_FGAS,
  DESTINAZIONI_USO_PORTALE,
  DESTINAZIONI_GAS_RECUPERATO,
  ESITI_CONTROLLO_PERDITE,
  GWP_FGAS_MAP,
  ORIGINI_GAS_AGGIUNTO,
  PROFILI_OPERATORE,
  TIPI_INTERVENTO_FGAS,
  TIPOLOGIE_APPARECCHIATURA_FGAS,
  calcFgasTco2,
  computeLeakCheckRule,
  createEmptyFgas,
} from './model';
import { FgasPrint } from './print';

/**
 * Scheda Banca Dati F-Gas (D.P.R. 146/2018, Reg. UE 2024/573). I percorsi seguono il formato
 * già salvato: le schede esistenti si aprono senza conversioni.
 */

const TAB_PRATICA = '1. Operatore & Pratica';
const TAB_APP = '2. Apparecchi & Gas';

const text = (id, label, extra = {}) => ({ id, type: 'text', label, ...extra });
const number = (id, label, extra = {}) => ({ id, type: 'number', label, ...extra });
const date = (id, label, extra = {}) => ({ id, type: 'date', label, now: false, ...extra });
const check = (id, label, extra = {}) => ({ id, type: 'checkbox', label, ...extra });
const select = (id, label, options, extra = {}) => ({ id, type: 'select', label, options, allowBlank: false, default: options[0], ...extra });
const nonVergine = (row) => Boolean(row.kg_aggiunti) && row.origine_gas_aggiunto !== ORIGINI_GAS_AGGIUNTO[0];
const otherSite = (doc) => !doc.same_luogo;
const luogo = (id, label, extra = {}) => text(`luogo.${id}`, label, { when: otherSite, ...extra });

const COMPANY_PATTERN = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|immobiliare|condominio|soc\.|studio|impresa|ditta)\b/i;

/** Cliente della rubrica -> Operatore: un'azienda in ragione sociale, una persona in nome e cognome. */
function operatoreFromClient(item, current = {}) {
  const rawName = String(item.name || '').trim();
  const isCompany = Boolean(item.vat || item.p_iva) || COMPANY_PATTERN.test(rawName);
  const parts = rawName.split(/\s+/).filter(Boolean);
  return {
    ...current,
    ragione_sociale: isCompany ? rawName : '',
    nome: !isCompany && parts.length >= 2 ? parts[0] : '',
    cognome: !isCompany ? (parts.length >= 2 ? parts.slice(1).join(' ') : rawName) : '',
    p_iva: item.vat || item.tax_id || '',
    codice_fiscale: item.cf || item.tax_id || '',
    indirizzo: item.address || '',
    cap: item.cap || '',
    comune: item.city || '',
    provincia: item.province || 'RM',
    telefono: item.phone || '',
    email: item.email || '',
  };
}

/** Scelto un gas noto, il GWP si compila da solo. */
function fillGwp(row) {
  const mapped = GWP_FGAS_MAP[String(row.fluido_frigorigeno || '').toUpperCase().replace(/[^A-Z0-9]/g, '')];
  return mapped ? { ...row, gwp: String(mapped) } : row;
}

const tco2 = (row, kg) => calcFgasTco2(row[kg], row.fluido_frigorigeno, row.gwp);

const sections = [
  {
    id: 'pratica',
    tab: TAB_PRATICA,
    title: 'Tipo intervento e stato trasmissione',
    fields: [
      {
        id: 'tipo_intervento',
        type: 'select',
        display: 'chips',
        label: 'Tipo intervento',
        allowBlank: false,
        wide: true,
        options: TIPI_INTERVENTO_FGAS.map((t) => ({ value: t.id, label: t.label })),
      },
      text('scheda_number', 'N° Scheda interna', { placeholder: 'Si assegna al salvataggio' }),
      date('data_intervento', 'Data intervento (calcola 30 gg)'),
      text('numero_pratica_banca_dati', 'N° Pratica / Cod. Banca Dati', { placeholder: 'Compila dopo invio sul portale' }),
      check('trasmessa', 'Comunicazione già trasmessa su bancadati.fgas.it', {
        wide: true,
        onChange: (next) => ({ ...next, data_trasmissione: next.trasmessa ? next.data_trasmissione || todayIso() : '' }),
      }),
      date('data_trasmissione', 'Data trasmissione', { when: (doc) => Boolean(doc.trasmessa) }),
    ],
  },
  {
    id: 'fiscale',
    tab: TAB_PRATICA,
    title: 'Estremi fattura / ricevuta e riferimenti interni',
    collapsible: true,
    collapsed: true,
    summary: (doc) => (doc.documento_numero ? `${doc.documento_tipo || 'Fattura'} N° ${doc.documento_numero}` : 'Richiesto sul portale F-Gas'),
    fields: [
      select('documento_tipo', 'Tipo documento fiscale', ['Fattura', 'Ricevuta fiscale / Scontrino', 'Intervento in garanzia / Contratto']),
      text('documento_numero', 'Numero fattura / documento', { placeholder: 'Es. 142/2026' }),
      date('documento_data', 'Data documento'),
      check('venduta_da_noi', 'Macchina venduta da noi (vendita non ancora comunicata al portale)', { wide: true, when: (doc) => doc.tipo_intervento === 'installazione' }),
      text('source_libretto_number', 'Rif. Libretto Impianto N°'),
      text('source_intervento_number', 'Rif. Rapporto Intervento N°'),
      text('codice_catasto', 'Codice Catasto Impianto (Lazio)'),
    ],
  },
  {
    id: 'certificati',
    tab: TAB_PRATICA,
    title: 'Certificati F-Gas impresa e tecnico (salvati come predefiniti)',
    collapsible: true,
    collapsed: true,
    summary: (doc) =>
      [doc.certificato_impresa ? `Impresa ${doc.certificato_impresa}` : 'Cert. Impresa da inserire', doc.patentino_tecnico ? `Patentino ${doc.patentino_tecnico}` : '']
        .filter(Boolean)
        .join(' · '),
    fields: [
      text('certificato_impresa', 'N° Certificato Impresa F-Gas', { placeholder: 'Es. FGAS-IMP-...' }),
      text('patentino_tecnico', 'N° Patentino Persona F-Gas', { placeholder: 'Es. PR-...' }),
      text('tecnico_nome', 'Nome Tecnico Certificato'),
      text('tecnico_cf', 'Codice Fiscale Tecnico', { uppercase: true }),
    ],
  },
  {
    id: 'operatore',
    tab: TAB_PRATICA,
    title: 'Operatore (proprietario / gestore) e sito',
    fields: [
      {
        id: 'operatore',
        type: 'cliente',
        label: 'Ragione Sociale / Cliente (rubrica)',
        placeholder: 'Cerca in rubrica o scrivi…',
        map: { name: 'ragione_sociale' },
        fromClient: operatoreFromClient,
      },
      text('operatore.cognome', 'Cognome (se privato / legale rapp.)'),
      text('operatore.nome', 'Nome'),
      { id: 'operatore.profilo', type: 'select', label: 'Profilo per il portale', placeholder: 'Automatico', options: PROFILI_OPERATORE },
      text('operatore.p_iva', 'P.IVA', { uppercase: true }),
      text('operatore.codice_fiscale', 'Codice Fiscale', { uppercase: true }),
      text('operatore.telefono', 'Telefono'),
      text('operatore.email', 'Email / PEC'),
      text('operatore.indirizzo', 'Indirizzo Operatore'),
      text('operatore.comune', 'Comune Operatore'),
      text('operatore.cap', 'CAP'),
      text('operatore.provincia', 'Provincia', { uppercase: true }),
      { id: 'destinazione_uso', type: 'select', label: 'Destinazione d’uso edificio', options: DESTINAZIONI_USO_PORTALE },
      check('same_luogo', 'Il sito di installazione coincide con l’indirizzo dell’Operatore', { wide: true }),
      luogo('indirizzo', 'Indirizzo sito installazione'),
      luogo('civico', 'Civico'),
      luogo('comune', 'Comune sito'),
      luogo('cap', 'CAP sito'),
      luogo('provincia', 'Provincia sito', { uppercase: true }),
      luogo('scala', 'Scala'),
      luogo('piano', 'Piano'),
      luogo('interno', 'Interno'),
    ],
  },
  {
    id: 'apparecchi',
    tab: TAB_APP,
    title: 'Apparecchiature e refrigerante',
    fields: [
      {
        id: 'apparecchi',
        type: 'repeater',
        label: 'Apparecchiature F-Gas',
        itemLabel: (row, index) => {
          const value = tco2(row, 'kg_presenti').text;
          return `${row.sigla || `APP ${index + 1}`}${value ? ` · ${value} tCO₂eq` : ''}`;
        },
        addLabel: '+ Aggiungi Apparecchio',
        emptyText: 'Nessun apparecchio.',
        min: 1,
        fields: [
          text('sigla', 'Sigla', { default: (_row, root) => `APP ${(root.apparecchi || []).length + 1}` }),
          select('tipologia_apparecchiatura', 'Tipologia apparecchiatura', TIPOLOGIE_APPARECCHIATURA_FGAS),
          text('fabbricante', 'Fabbricante / Marca'),
          text('modello', 'Modello'),
          text('matricola', 'Matricola (S/N)'),
          text('fluido_frigorigeno', 'Fluido F-Gas', { default: 'R32', placeholder: 'Es. R32, R410A, R134A', suggestions: Object.keys(GWP_FGAS_MAP), onChange: fillGwp }),
          number('gwp', 'GWP (auto)', { default: '675' }),
          number('kg_presenti', 'Carica presente (kg)', { placeholder: 'Es. 1,45' }),
          number('carico_massimo_kg', 'Carico massimo (kg)', { placeholder: 'Vuoto = carica presente + aggiunta' }),
          number('kg_aggiunti', 'Gas aggiunto (kg)', { placeholder: '0 se nessuno' }),
          number('kg_recuperati', 'Gas recuperato (kg)', { placeholder: '0 se nessuno' }),
          {
            id: 'controllo_perdite_regola',
            type: 'computed',
            label: 'Controllo perdite',
            wide: true,
            compute: (row) => computeLeakCheckRule(tco2(row, 'kg_presenti').num, row.ermeticamente_sigillata, row.sistema_rilevamento_perdite).label,
          },
          check('ermeticamente_sigillata', 'Apparecchiatura ermeticamente sigillata'),
          check('sistema_rilevamento_perdite', 'Sistema automatico rilevamento perdite (leak detector)'),
          check('fornito_da_terzi', 'Gas aggiunto fornito dal cliente / terzi'),
          text('codice_univoco_banca_dati', 'Codice Univoco Banca Dati (se già censita)', { placeholder: 'Es. 01*123456*12345678' }),
          number('anno_costruzione', 'Anno costruzione'),
          text('data_installazione', 'Data o anno di installazione', { placeholder: 'Es. 2019 oppure 12/05/2019', when: (_row, root) => !['installazione', 'smantellamento'].includes(root?.tipo_intervento) }),
          number('num_circuiti', 'Numero circuiti', { default: '1' }),
          number('circuito_numero', 'Circuito di questa riga', { placeholder: '1, 2…', when: (row) => Number(row.num_circuiti) > 1 }),
          select('origine_gas_aggiunto', 'Origine gas aggiunto', ORIGINI_GAS_AGGIUNTO),
          text('gas_impianto_nome', 'Impianto che ha rigenerato / riciclato il gas', { placeholder: 'Vuoto se riciclato da noi sulla stessa macchina', when: nonVergine }),
          text('gas_impianto_comune', 'Comune di quell’impianto', { when: nonVergine }),
          select('destinazione_gas_recuperato', 'Destinazione gas recuperato', DESTINAZIONI_GAS_RECUPERATO),
          {
            id: 'esito_controllo_perdite',
            type: 'select',
            label: 'Esito controllo perdite',
            placeholder: '____ (in loco)',
            options: ESITI_CONTROLLO_PERDITE.filter((e) => e.id).map((e) => ({ value: e.id, label: e.label })),
          },
          text('causa_perdita', 'Causa perdita (se rilevata)', { placeholder: 'Solo se perdita rilevata', suggestions: CAUSE_PERDITA_FGAS }),
          text('note_apparecchio', 'Note apparecchio', { wide: true }),
        ],
      },
      { id: 'note_generali', type: 'textarea', label: 'Note tecniche generali', rows: 2 },
    ],
  },
];

export const fgasSchema = defineSchema({
  id: 'fgas',
  title: 'Scheda F-Gas',
  defaults: () => createEmptyFgas(),
  print: { layout: FgasPrint },
  sections,
});
