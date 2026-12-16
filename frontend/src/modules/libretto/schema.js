import { defineSchema } from '../../core/forms/schema';
import { CommittenteField, NameplatePhotos, PowerTotals, ResponsabileActions } from './fields';
import {
  DESTINAZIONI_USO_LAZIO,
  FLUIDI_UTENZE_PDC,
  GWP_MAP,
  QUALIFICHE_RESPONSABILE,
  SORGENTI_ESTERNE_PDC,
  TERZO_RESPONSABILE_CRIMA,
  TIPOLOGIE_CICLO_PDC,
  TIPOLOGIE_INTERVENTO_LIBRETTO,
  TIPOLOGIE_UNITA_INTERNA,
  UTILIZZI_ACCUMULO,
  createEmptyAccumulo,
  createEmptyCaldaia,
  createEmptyControllo,
  createEmptyLibretto,
  createEmptyMacchinaFrigo,
  createEmptyResponsabile,
  createEmptyUnitaInterna,
} from './model';
import { LibrettoPrint } from './print';

/**
 * Libretto di impianto (Regione Lazio). I percorsi seguono il formato già salvato:
 * i libretti esistenti si aprono senza conversioni.
 */

const TAB_DATI = '1. Dati & Responsabile';
const TAB_FOTO = '2. Foto Targhette AI';
const TAB_MACCHINE = '3. Macchine & Schede';

const text = (path, label, extra = {}) => ({ id: path, type: 'text', label, ...extra });
const number = (path, label, extra = {}) => ({ id: path, type: 'number', label, ...extra });
const date = (path, label, extra = {}) => ({ id: path, type: 'date', label, now: false, ...extra });
const check = (path, label, extra = {}) => ({ id: path, type: 'checkbox', label, ...extra });
const select = (path, label, options, extra = {}) => ({ id: path, type: 'select', label, options, allowBlank: false, ...extra });
const chips = (path, label, options, extra = {}) => select(path, label, options, { display: 'chips', wide: true, ...extra });
const custom = (id, component, extra = {}) => ({ id, type: 'custom', component, wide: true, ...extra });
const byId = (list) => list.map((o) => ({ value: o.id, label: o.label }));
const resp = (key, label, extra) => text(`responsabile.${key}`, label, extra);
const ub = (key, label, extra) => text(`ubicazione.${key}`, label, extra);

const isCrima = (r) =>
  r?.p_iva === TERZO_RESPONSABILE_CRIMA.p_iva || r?.codice_fiscale === TERZO_RESPONSABILE_CRIMA.codice_fiscale;

/** "Terzo Responsabile" compila CRI.MA.; tornando a un'altra qualifica quei dati spariscono. */
export function applyQualifica(next, prev) {
  const qualifica = next.responsabile.qualifica;
  if (qualifica === 'terzo_responsabile') return { ...next, responsabile: { ...TERZO_RESPONSABILE_CRIMA } };
  return isCrima(prev.responsabile) ? { ...next, responsabile: createEmptyResponsabile(qualifica) } : next;
}

const applyFluido = (next) => {
  const mapped = GWP_MAP[String(next.fluido_frigorigeno || '').toUpperCase().replace(/[^A-Z0-9]/g, '')];
  return mapped ? { ...next, gwp: String(mapped) } : next;
};

/**
 * Righe nuove complete dei loro valori di partenza; togliendo una riga le sigle
 * automatiche (GF 1, GF 2…) si rinumerano, quelle scritte a mano restano.
 */
export const listRules = (key, create, prefix) => (next, prev) => {
  let rows = next[key].map((row, i) => (row.id ? row : { ...create(i + 1), ...row }));
  if (prefix && rows.length < (prev[key]?.length || 0)) {
    const automatic = new RegExp(`^${prefix}\\s*\\d+$`, 'i');
    rows = rows.map((row, i) => {
      const sigla = String(row.sigla || '').trim();
      return !sigla || automatic.test(sigla) ? { ...row, sigla: `${prefix} ${i + 1}` } : row;
    });
  }
  return { ...next, [key]: rows };
};

const accumuliRules = listRules('accumuli', createEmptyAccumulo, 'AC');

const rows = (key, label, itemName, fields, onChange) => ({
  id: key,
  type: 'repeater',
  label,
  itemLabel: (row, i) => row.sigla || `${itemName} ${i + 1}`,
  addLabel: `+ Aggiungi ${itemName}`,
  onChange,
  fields,
});

const sections = [
  {
    id: 'responsabile',
    tab: TAB_DATI,
    title: 'Responsabile dell’Impianto (Scheda 1 · Sez. 1.6)',
    fields: [
      chips('responsabile.qualifica', 'Qualifica', byId(QUALIFICHE_RESPONSABILE), { onChange: applyQualifica }),
      custom('resp_actions', ResponsabileActions),
      resp('cognome', 'Cognome (o Legale Rapp.)', { placeholder: 'Es. Rossi' }),
      resp('nome', 'Nome', { placeholder: 'Es. Mario' }),
      resp('codice_fiscale', 'Codice Fiscale', { uppercase: true }),
      resp('ragione_sociale', 'Ragione Sociale (se società / condominio)'),
      resp('p_iva', 'Partita IVA'),
      resp('indirizzo', 'Indirizzo'),
      resp('comune', 'Comune'),
      resp('cap', 'CAP'),
      resp('provincia', 'Provincia', { uppercase: true }),
      resp('telefono', 'Telefono'),
      resp('email', 'Email / PEC'),
    ],
  },
  {
    id: 'impianto',
    tab: TAB_DATI,
    title: 'Ubicazione Impianto, Catasto e Servizi (Sez. 1.1 – 1.3)',
    fields: [
      text('libretto_number', 'N° Libretto interno', { placeholder: 'Si assegna al salvataggio' }),
      text('codice_catasto', 'Codice Catasto Impianto (Lazio)', { placeholder: 'Opzionale / se già assegnato' }),
      date('date', 'Data compilazione'),
      custom('committente_nome', CommittenteField),
      select('ubicazione.destinazione_uso', 'Destinazione d’uso edificio', DESTINAZIONI_USO_LAZIO, { wide: true }),
      ub('indirizzo', 'Indirizzo (Via / Piazza)'),
      ub('civico', 'Civico'),
      ub('comune', 'Comune impianto'),
      ub('cap', 'CAP impianto'),
      ub('provincia', 'Provincia impianto', { uppercase: true }),
      ub('fornitore_energia', 'Fornitore energia'),
      ub('scala', 'Scala'),
      ub('piano', 'Piano'),
      ub('interno', 'Interno'),
      ub('foglio', 'Catasto — Foglio'),
      ub('particella', 'Particella / Mappale'),
      ub('subalterno', 'Subalterno'),
      ub('pod', 'Codice POD (Elettrico)', { placeholder: 'IT001E...' }),
      ub('pdr', 'Codice PDR (Gas, opzionale)'),
      number('ubicazione.volume_lordo_m3', 'Volume lordo climatizzato (m³)'),
      chips('tipologia_intervento', 'Tipologia intervento', byId(TIPOLOGIE_INTERVENTO_LIBRETTO)),
      check('servizi.climatizzazione_estiva', 'Climatizzazione estiva'),
      check('servizi.climatizzazione_invernale', 'Climatizzazione invernale'),
      check('servizi.produzione_acs', 'Produzione ACS'),
    ],
  },
  {
    id: 'copertina',
    tab: TAB_DATI,
    title: 'Copertina personalizzata & Sezioni da stampare',
    fields: [
      check('cover_options.include_cover', 'Includi Copertina elegante con logo CRI.MA.'),
      check('cover_options.include_scheda_567', 'Includi Schede 5, 6 e 7 (Sottosistemi e Split interni)'),
      check('cover_options.include_scheda_8', 'Includi Scheda 8 (Sistemi di accumulo / Bollitori)'),
      check('cover_options.include_scheda_11_12', 'Includi Schede 11.2 / 12 (Registro Controlli e Manutenzioni)'),
      text('cover_options.cover_tagline', 'Dicitura copertina sopra al nome azienda', { wide: true }),
    ],
  },
  {
    id: 'targhette',
    tab: TAB_FOTO,
    title: 'Carica le foto delle targhette delle macchine',
    fields: [custom('nameplate_photos', NameplatePhotos)],
  },
  {
    id: 'macchine',
    tab: TAB_MACCHINE,
    title: 'Scheda 4.4 · Unità Esterne / Pompe di Calore',
    fields: [
      custom('power_totals', PowerTotals),
      rows('macchine_frigo', 'Macchine frigorifere / PdC', 'Macchina', [
        text('sigla', 'Sigla'),
        text('fabbricante', 'Fabbricante / Marca'),
        text('modello', 'Modello'),
        text('matricola', 'Matricola (S/N)'),
        text('anno_fabbricazione', 'Anno fabbricazione'),
        text('alimentazione', 'Alimentazione'),
        number('potenza_frigorifera_kw', 'Potenza frigorifera nom. (kW)'),
        number('potenza_termica_kw', 'Potenza termica nom. (kW)'),
        number('num_circuiti', 'N° circuiti frigoriferi'),
        number('potenza_assorbita_frigo_kw', 'Pot. assorbita Raffr. (kW)'),
        number('potenza_assorbita_risc_kw', 'Pot. assorbita Risc. (kW)'),
        text('fluido_frigorigeno', 'Fluido frigorigeno (es. R32)', { onChange: applyFluido }),
        number('carica_refrigerante_kg', 'Carica refrigerante (kg)'),
        number('gwp', 'GWP'),
        text('note', 'Note'),
        text('tipologia_ciclo', 'Tipologia ciclo', { suggestions: TIPOLOGIE_CICLO_PDC }),
        date('data_installazione', 'Data installazione'),
        text('sorgente_esterna', 'Sorgente lato esterno', { suggestions: SORGENTI_ESTERNE_PDC }),
        text('fluido_utenze', 'Fluido lato utenze', { suggestions: FLUIDI_UTENZE_PDC }),
      ], listRules('macchine_frigo', createEmptyMacchinaFrigo, 'GF')),
    ],
  },
  {
    id: 'interne',
    tab: TAB_MACCHINE,
    title: 'Scheda 7 · Unità Interne / Split',
    fields: [
      rows('unita_interne', 'Terminali di emissione', 'Unità interna', [
        text('tipologia', 'Tipologia (scegli o scrivi)', { suggestions: TIPOLOGIE_UNITA_INTERNA }),
        text('sigla', 'Sigla'),
        text('locale', 'Locale (es. Soggiorno)'),
        text('fabbricante', 'Fabbricante'),
        text('modello', 'Modello'),
        text('matricola', 'Matricola'),
        number('potenza_frigo_kw', 'Pot. Frigo (kW)'),
        number('potenza_termica_kw', 'Pot. Termica (kW)'),
      ], listRules('unita_interne', createEmptyUnitaInterna, 'UI')),
    ],
  },
  {
    id: 'accumuli',
    tab: TAB_MACCHINE,
    title: 'Scheda 8 · Bollitori / Accumuli',
    fields: [
      rows('accumuli', 'Sistemi di accumulo', 'Accumulo', [
        text('sigla', 'Sigla'),
        text('fabbricante', 'Fabbricante'),
        text('modello', 'Modello'),
        text('matricola', 'Matricola'),
        number('capacita_litri', 'Capacità (Litri)'),
        text('utilizzo', 'Utilizzo', { suggestions: UTILIZZI_ACCUMULO }),
        text('coibentazione', 'Coibentazione', { placeholder: 'Presente / Assente' }),
        date('data_installazione', 'Data installazione'),
        text('note', 'Note'),
      ], (next, prev) => {
        const out = accumuliRules(next, prev);
        return out.accumuli.length > (prev.accumuli?.length || 0)
          ? { ...out, cover_options: { ...out.cover_options, include_scheda_8: true } }
          : out;
      }),
    ],
  },
  {
    id: 'caldaie',
    tab: TAB_MACCHINE,
    title: 'Scheda 4.1 · Gruppi Termici / Caldaie',
    fields: [
      rows('caldaie', 'Caldaie', 'Caldaia', [
        text('fabbricante', 'Fabbricante'),
        text('modello', 'Modello'),
        text('matricola', 'Matricola'),
        text('combustibile', 'Combustibile'),
        number('potenza_termica_utile_kw', 'Potenza utile (kW)'),
      ], listRules('caldaie', createEmptyCaldaia, 'GT')),
    ],
  },
  {
    id: 'verifiche',
    tab: TAB_MACCHINE,
    title: 'Sottosistemi e Verifiche (Schede 5, 6, 7 & 11.2 / 12)',
    fields: [
      text('sottosistemi.regolazione', 'Scheda 5 — Regolazione'),
      text('sottosistemi.distribuzione', 'Scheda 6 — Distribuzione'),
      text('sottosistemi.emissione', 'Scheda 7 — Emissione'),
      text('sottosistemi.trattamento_acqua', 'Scheda 2 — Trattamento acqua'),
      rows('controlli', 'Registro Controlli (Schede 11.2 / 12)', 'Controllo', [
        date('data', 'Data controllo'),
        text('tipo_intervento', 'Tipo intervento'),
        text('tecnico', 'Tecnico'),
        text('esito', 'Esito'),
        text('note', 'Note controllo'),
        check('assenza_perdite_fgas', 'Assenza perdite F-Gas'),
        check('pulizia_filtri', 'Pulizia filtri'),
        check('verifica_scarico_condensa', 'Scarico condensa OK'),
      ], listRules('controlli', () => createEmptyControllo())),
      { id: 'note_generali', type: 'textarea', label: 'Note tecniche generali', rows: 2 },
    ],
  },
];

export const librettoSchema = defineSchema({
  id: 'libretti_impianto',
  title: 'Libretto di Impianto',
  numbering: { series: 'libretti_impianto' },
  defaults: createEmptyLibretto,
  sections,
  print: { layout: LibrettoPrint },
});
