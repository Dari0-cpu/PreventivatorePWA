import React from 'react';
import { defineSchema } from '../../core/forms/schema';
import { makeId } from '../../quote/quoteModel';
import { CadEditor } from './cad/CadEditor';
import {
  BUILDING_USES,
  COPY_TARGETS,
  DM37_LETTERS,
  INTERVENTION_TYPES,
  NORM_PRESETS,
  createEmptyDico,
  syncMaterialsFromCad,
} from './model';
import { DicoPrint } from './print';

/**
 * Dichiarazione di Conformità D.M. 37/08. I percorsi seguono il formato già salvato:
 * le DiCo esistenti si aprono senza conversioni.
 */

const TAB_ALLEGATO = '1. Allegato I & Fascicolo';
const TAB_CAD = '2. Disegno CAD';
const TAB_MATERIALI = '3. Materiali';
const TAB_FOTO = '4. Foto';

const text = (path, label, extra = {}) => ({ id: path, type: 'text', label, ...extra });
const area = (path, label, extra = {}) => ({ id: path, type: 'textarea', label, rows: 2, ...extra });
const check = (path, label, extra = {}) => ({ id: path, type: 'checkbox', label, ...extra });
const select = (path, label, options, extra = {}) => ({ id: path, type: 'select', label, options, allowBlank: false, ...extra });
const chips = (path, label, options, extra = {}) => select(path, label, options, { display: 'chips', wide: true, ...extra });
const byId = (list) => list.map((o) => ({ value: o.id, label: o.label }));
const setAttachment = (doc, key, value) => ({ ...doc, attachments: { ...doc.attachments, [key]: value } });

/** Lo spunto dell'allegato segue il contenuto: acceso quando si aggiunge, spento se si svuota. */
const trackAttachment = (key, attachment) => (next, prev) => {
  const count = next[key]?.length || 0;
  if (count === 0) return setAttachment(next, attachment, false);
  return count > (prev[key]?.length || 0) ? setAttachment(next, attachment, true) : next;
};

const trackMaterials = trackAttachment('materials', 'relazione_materiali');

const onMaterials = (next, prev) =>
  trackMaterials(
    { ...next, materials: next.materials.map((row) => (row.id ? row : { ...row, id: makeId('mat') })) },
    prev,
  );

/** Il cliente scelto in rubrica compila anche l'ubicazione ancora vuota. */
function fillLocation(next, prev) {
  const c = next.client || {};
  if (c.address === prev.client?.address && c.city === prev.client?.city) return next;
  const loc = next.location || {};
  return {
    ...next,
    location: {
      ...loc,
      address: loc.address || c.address || '',
      cap: loc.cap || c.cap || '',
      city: loc.city || c.city || '',
      province: loc.province || c.province || 'RM',
    },
  };
}

/** Materiali dal disegno: le righe scritte a mano restano. */
export function syncFromCad(doc) {
  const materials = syncMaterialsFromCad(doc.drawing, doc.materials);
  return {
    ...doc,
    materials,
    attachments: {
      ...doc.attachments,
      relazione_materiali: materials.length > 0,
      schema_impianto: (doc.drawing?.elements?.length || 0) > 0,
    },
  };
}

function CadField({ value, onChange, doc, onDocChange }) {
  return <CadEditor drawing={value} onChangeDrawing={onChange} onSyncMaterials={() => onDocChange(syncFromCad(doc))} />;
}

function ImportCadButton({ doc, onDocChange }) {
  return (
    <button type="button" className="btn btn-primary btn-sm" onClick={() => onDocChange(syncFromCad(doc))}>
      Importa dal CAD
    </button>
  );
}

function NormPresets({ doc, onDocChange }) {
  const append = (norm) => {
    const current = (doc.norms || '').trim();
    if (!current.includes(norm)) onDocChange({ ...doc, norms: current ? `${current}\n${norm}` : norm });
  };
  return (
    <div className="chip-row">
      {NORM_PRESETS.map((norm) => (
        <button key={norm} type="button" className="chip" onClick={() => append(norm)}>
          + {norm}
        </button>
      ))}
    </div>
  );
}

const relazione = (key, label) =>
  check(`relazione_schematica.${key}`, label, { when: (doc) => Boolean(doc.document_options?.include_relazione_schematica) });
const relazioneText = (key, label, extra = {}) =>
  text(`relazione_schematica.${key}`, label, { when: (doc) => Boolean(doc.document_options?.include_relazione_schematica), ...extra });

const sections = [
  {
    id: 'impresa',
    tab: TAB_ALLEGATO,
    title: 'Estremi DiCo, Titolare e Responsabile Tecnico',
    fields: [
      text('dico_number', 'Protocollo / N° DiCo', { placeholder: 'Si assegna al salvataggio' }),
      { id: 'date', type: 'date', label: 'Data rilascio', now: false },
      select('copy_for', 'Copia destinata a', COPY_TARGETS),
      text('rt.titolare', 'Titolare / Legale Rappresentante'),
      text('rt.responsabile_tecnico', 'Responsabile Tecnico'),
      text('rt.cciaa_provincia', 'CCIAA Provincia', { placeholder: 'Roma (RM)' }),
      text('rt.cciaa_numero', 'N° REA'),
      text('rt.albo_artigiani', 'Albo Artigiani (opzionale)'),
    ],
  },
  {
    id: 'committente',
    tab: TAB_ALLEGATO,
    title: 'Destinatario e dati catastali',
    fields: [
      { id: 'client', type: 'cliente', label: 'Committente', placeholder: 'Es. Mario Rossi', onChange: fillLocation },
      text('client.tax_id', 'C.F. / P.IVA Committente', { uppercase: true }),
      check('same_owner', 'Il proprietario coincide con il committente', { wide: true }),
      text('owner_name', 'Proprietario', { when: (doc) => !doc.same_owner }),
      text('owner_address', 'Indirizzo proprietario', { when: (doc) => !doc.same_owner }),
      text('location.address', 'Via / Piazza'),
      text('location.civico', 'Civico'),
      text('location.city', 'Comune'),
      text('location.scala', 'Scala'),
      text('location.piano', 'Piano'),
      text('location.interno', 'Interno'),
      text('location.foglio', 'Catasto: Sezione / Foglio'),
      text('location.particella', 'Particella'),
      text('location.subalterno', 'Subalterno'),
    ],
  },
  {
    id: 'impianto',
    tab: TAB_ALLEGATO,
    title: 'Impianto, Norme e Sezioni del Fascicolo',
    fields: [
      area('impianto_descrizione', 'Descrizione schematica dell’impianto'),
      chips('intervention_type', 'Tipo intervento', byId(INTERVENTION_TYPES)),
      text('intervention_other', 'Specifica altro tipo intervento', { wide: true, when: (doc) => doc.intervention_type === 'altro' }),
      chips('building_use', 'Destinazione d’uso', byId(BUILDING_USES)),
      {
        id: 'letters',
        type: 'checkbox_group',
        label: 'Lettere D.M. 37/08',
        options: DM37_LETTERS.map((l) => ({ value: l.code, label: l.label })),
      },
      area('norms', 'Norme tecniche seguite'),
      { id: 'norm_presets', type: 'custom', component: NormPresets, wide: true },
    ],
  },
  {
    id: 'allegati',
    tab: TAB_ALLEGATO,
    title: 'Allegati Obbligatori e Facoltativi (Allegato I)',
    fields: [
      check('attachments.progetto', 'Progetto ai sensi degli artt. 5 e 7', {
        onChange: (next) => (next.attachments.progetto ? { ...next, project_respected: true } : next),
      }),
      check('project_respected', 'Dichiara: rispettato il progetto redatto ai sensi dell’art. 5'),
      text('project_author', 'Progettista (Nome, qualifica e Albo)', {
        wide: true,
        when: (doc) => Boolean(doc.project_respected || doc.attachments?.progetto),
      }),
      check('attachments.relazione_materiali', 'Relazione con tipologie dei materiali utilizzati'),
      check('attachments.schema_impianto', 'Schema di impianto realizzato'),
      check('attachments.riferimento_dico_precedenti', 'Riferimento a DiCo precedenti o parziali'),
      text('previous_dico_ref', 'Riferimento DiCo precedenti (Impresa e data)', {
        when: (doc) => Boolean(doc.attachments?.riferimento_dico_precedenti),
      }),
      check('attachments.visura_camerale', 'Copia certificato requisiti tecnico-professionali (Visura)'),
      check('attachments.attestazione_non_normalizzati', 'Attestazione materiali/sistemi non normalizzati'),
      check('attachments.relazione_fotografica', 'Allegato facoltativo: Relazione fotografica'),
      text('attachments.altri_allegati', 'Altri allegati facoltativi (testo libero)', { wide: true }),
    ],
  },
  {
    id: 'fascicolo',
    tab: TAB_ALLEGATO,
    title: 'Composizione del Fascicolo PDF',
    fields: [
      check('document_options.include_cover', 'Includi Copertina formale del fascicolo'),
      check('document_options.include_legenda', 'Includi Pagina 2 — Legenda ministeriale (note 1–10)'),
      check('document_options.include_relazione_schematica', 'Includi Sez. I & II — Relazione schematica'),
      check('document_options.include_libretto', 'Allega Libretto d’Uso e Manutenzione + Ricevuta'),
      select(
        'document_options.libretto_type',
        'Tipologia Libretto Uso e Manutenzione',
        [
          { value: 'clima', label: 'Climatizzazione ad espansione diretta (F-Gas)' },
          { value: 'termico', label: 'Impianto termico / Caldaia (DPR 74/2013)' },
          { value: 'idrico_gas', label: 'Impianto Idrico-Sanitario / Gas' },
        ],
        { wide: true, when: (doc) => Boolean(doc.document_options?.include_libretto) },
      ),
      relazione('nuovo_impianto', 'Nuovo impianto'),
      relazione('modifica_esistente', 'Modifica / Rifacimento impianto esistente'),
      relazione('installazione_apparecchi', 'Installazione / allacciamento apparecchi'),
      relazione('installazione_tubazione', 'Installazione tratti di tubazione'),
      relazione('collegamento_canna_fumaria', 'Collegamento apparecchi a canna fumaria'),
      relazione('aperture_ventilazione', 'Realizzazione aperture di ventilazione'),
      relazione('aperture_aerazione', 'Realizzazione aperture di aerazione'),
      relazione('esecuzione_progetto', 'Esecuzione effettuata in conformità di un progetto'),
      relazione('esecuzione_installatore', 'Esecuzione e dimensionamento a cura dell’Installatore'),
      relazioneText('potenza_kw', 'Potenza collegata (kW)'),
      relazioneText('pdr', 'Codice PDR (opzionale)', { placeholder: '14 cifre' }),
      relazioneText('altro_testo', 'Nota / Dettaglio lavori (Sez. II)', { wide: true }),
    ],
  },
  {
    id: 'cad',
    tab: TAB_CAD,
    title: 'Schema di impianto',
    fields: [{ id: 'drawing', type: 'custom', component: CadField, wide: true }],
  },
  {
    id: 'materiali',
    tab: TAB_MATERIALI,
    title: 'Sez. III — Tipologia dei prodotti impiegati',
    fields: [
      { id: 'cad_import', type: 'custom', component: ImportCadButton, wide: true },
      {
        id: 'materials',
        type: 'repeater',
        label: 'Materiali',
        itemLabel: (row, index) => `${row.code || `Riga ${index + 1}`}${row.description ? ` · ${row.description}` : ''}`,
        addLabel: '+ Aggiungi riga',
        emptyText: 'Nessun materiale inserito. Carica un modello pronto o disegna nel CAD e premi “Importa dal CAD”.',
        onChange: onMaterials,
        fields: [
          text('location', 'Ubicazione (es. Mansarda)'),
          text('code', 'Rif. (P1)'),
          text('description', 'Componente'),
          text('brand', 'Costruttore / Marca'),
          text('serial', 'Matricola'),
          text('material', 'Materiale'),
          text('qty', 'Q.tà', { default: '1' }),
          text('dimension', 'Diametro'),
          text('length', 'Lungh. (m)'),
          text('posa', 'Installazione'),
          text('norm', 'Attestati / CE', { default: 'Marcatura CE' }),
        ],
      },
    ],
  },
  {
    id: 'foto',
    tab: TAB_FOTO,
    title: 'Relazione Fotografica',
    fields: [
      {
        id: 'photos',
        type: 'foto',
        label: 'Foto',
        addLabel: '+ Carica foto',
        emptyText: 'Nessuna foto caricata.',
        maxSize: 1000,
        onChange: trackAttachment('photos', 'relazione_fotografica'),
      },
    ],
  },
];

export const dicoSchema = defineSchema({
  id: 'dico_documents',
  title: 'Dichiarazione di Conformità',
  numbering: { series: 'dico_documents' },
  defaults: createEmptyDico,
  sections,
  print: { layout: DicoPrint },
});
