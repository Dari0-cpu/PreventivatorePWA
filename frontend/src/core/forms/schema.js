/**
 * Schema dei moduli: un solo file per documento (`modules/<id>/schema.js`)
 * descrive campi, sezioni, condizioni e stampa. Regola d'oro: un campo nuovo
 * = una riga in `sections[].fields`, e compare sia nel modulo sia nella stampa.
 *
 * Forma:
 *   {
 *     id, title, numbering?: { series, format },
 *     defaults?: () => ({...}),
 *     sections: [{ id, title, tab?, collapsible?, collapsed?, when?(doc), summary?(doc), fields: [...] }],
 *     print?: { layout: 'auto' | Component },
 *   }
 *
 * Campo: { id, type, label, path?, required?, when?(doc), hint?, placeholder?,
 *          default?, options?, print?: { width, hidden, label, render } , ... }
 * `path` (default = id) accetta la notazione a punti: "client.name".
 */

export const FIELD_TYPES = Object.freeze([
  'text',
  'textarea',
  'number',
  'amount',
  'date',
  'time',
  'datetime',
  'select',
  'checkbox',
  'checkbox_group',
  'si_no_nc',
  'repeater',
  'firma',
  'foto',
  'cliente',
  'computed',
  'custom',
]);

const NEEDS_OPTIONS = new Set(['select', 'checkbox_group']);

export class SchemaError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SchemaError';
  }
}

/* ------------------------------ percorsi ------------------------------ */

/** Legge `a.b.c` da un oggetto; undefined se manca un livello. */
export function getPath(obj, path) {
  if (obj === null || obj === undefined) return undefined;
  let current = obj;
  for (const key of String(path).split('.')) {
    if (current === null || current === undefined) return undefined;
    current = current[key];
  }
  return current;
}

/** Copia dell'oggetto con `a.b.c` impostato (non muta l'originale). */
export function setPath(obj, path, value) {
  const keys = String(path).split('.');
  const clone = (source) => (Array.isArray(source) ? [...source] : { ...(source || {}) });
  const root = clone(obj);
  let node = root;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const next = node[keys[i]];
    node[keys[i]] = clone(next && typeof next === 'object' ? next : {});
    node = node[keys[i]];
  }
  node[keys[keys.length - 1]] = value;
  return root;
}

export function fieldPath(field) {
  return field.path || field.id;
}

/* ------------------------------ opzioni ------------------------------- */

/** ['a', {value:'b', label:'B'}] -> [{value, label}] */
export function normalizeOptions(options) {
  return (options || []).map((option) =>
    option && typeof option === 'object'
      ? { value: option.value, label: option.label ?? String(option.value) }
      : { value: option, label: String(option) },
  );
}

/** Opzioni del campo: elenco fisso oppure funzione del documento (`options: (doc) => [...]`). */
export function resolveOptions(field, doc) {
  const raw = typeof field.options === 'function' ? field.options(doc) : field.options;
  return normalizeOptions(raw);
}

/** Etichetta leggibile del valore scelto (usata anche dalla stampa). */
export function optionLabel(field, value, doc) {
  const found = resolveOptions(field, doc).find((o) => o.value === value);
  return found ? found.label : value ?? '';
}

/* ----------------------------- condizioni ----------------------------- */

/** Vero se l'elemento (sezione o campo) va mostrato per questo documento. */
export function isVisible(item, doc, root) {
  if (typeof item.when !== 'function') return true;
  try {
    return Boolean(item.when(doc, root));
  } catch {
    return false; // una condizione che esplode non deve rompere la schermata
  }
}

export function visibleSections(schema, doc) {
  return schema.sections.filter((section) => isVisible(section, doc));
}

export function visibleFields(section, doc) {
  return section.fields.filter((field) => isVisible(field, doc));
}

/** Tab nell'ordine di prima comparsa. Le sezioni senza `tab` vanno nella prima. */
export function schemaTabs(schema, doc) {
  const tabs = [];
  for (const section of schema.sections) {
    if (doc !== undefined && !isVisible(section, doc)) continue;
    if (section.tab && !tabs.includes(section.tab)) tabs.push(section.tab);
  }
  return tabs;
}

export function sectionTab(schema, section) {
  return section.tab || schemaTabs(schema)[0] || null;
}

/* ----------------------------- validazione ---------------------------- */

function fail(where, message) {
  throw new SchemaError(`${where}: ${message}`);
}

function checkUnique(ids, where, kind) {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) fail(where, `${kind} duplicato "${id}"`);
    seen.add(id);
  }
}

function validateField(field, where) {
  if (!field || typeof field !== 'object') fail(where, 'campo non valido');
  if (!field.id || typeof field.id !== 'string') fail(where, 'campo senza "id"');
  const here = `${where} > ${field.id}`;
  if (!FIELD_TYPES.includes(field.type)) {
    fail(here, `tipo "${field.type}" sconosciuto (ammessi: ${FIELD_TYPES.join(', ')})`);
  }
  if (field.type !== 'custom' && field.type !== 'computed' && field.label === undefined) {
    fail(here, 'manca "label"');
  }
  if (NEEDS_OPTIONS.has(field.type) && !Array.isArray(field.options) && typeof field.options !== 'function') {
    fail(here, `il tipo "${field.type}" richiede "options" (elenco o funzione del documento)`);
  }
  if (field.onChange !== undefined && typeof field.onChange !== 'function') {
    fail(here, '"onChange" deve essere una funzione (nextDoc, prevDoc) => nextDoc');
  }
  if (field.type === 'computed' && typeof field.compute !== 'function') {
    fail(here, 'il tipo "computed" richiede "compute(doc)"');
  }
  if (field.type === 'custom' && typeof field.component !== 'function' && typeof field.component !== 'object') {
    fail(here, 'il tipo "custom" richiede "component"');
  }
  if (field.when !== undefined && typeof field.when !== 'function') {
    fail(here, '"when" deve essere una funzione (doc) => boolean');
  }
  if (field.type === 'repeater') {
    if (!Array.isArray(field.fields) || field.fields.length === 0) {
      fail(here, 'il tipo "repeater" richiede "fields"');
    }
    checkUnique(field.fields.map((f) => f.id), here, 'campo');
    field.fields.forEach((child) => {
      if (child.type === 'repeater') fail(here, 'repeater annidati non supportati');
      validateField(child, here);
    });
  }
}

/**
 * Controlla lo schema all'avvio e lo restituisce com'è. Errori chiari subito,
 * invece di una schermata rotta durante l'uso.
 */
export function defineSchema(schema) {
  if (!schema || typeof schema !== 'object') throw new SchemaError('schema mancante');
  if (!schema.id || typeof schema.id !== 'string') throw new SchemaError('schema senza "id"');
  const where = `schema "${schema.id}"`;
  if (!Array.isArray(schema.sections) || schema.sections.length === 0) {
    fail(where, 'servono "sections"');
  }
  if (schema.defaults !== undefined && typeof schema.defaults !== 'function') {
    fail(where, '"defaults" deve essere una funzione');
  }
  checkUnique(schema.sections.map((s) => s.id), where, 'sezione');

  const paths = [];
  for (const section of schema.sections) {
    if (!section.id) fail(where, 'sezione senza "id"');
    const sWhere = `${where} > sezione "${section.id}"`;
    if (!Array.isArray(section.fields)) fail(sWhere, 'manca "fields"');
    if (section.when !== undefined && typeof section.when !== 'function') {
      fail(sWhere, '"when" deve essere una funzione (doc) => boolean');
    }
    checkUnique(section.fields.map((f) => f.id), sWhere, 'campo');
    section.fields.forEach((field) => {
      validateField(field, sWhere);
      if (field.type !== 'computed') paths.push(fieldPath(field));
    });
  }
  checkUnique(paths, where, 'percorso dati');
  return schema;
}

/* ------------------------- valori e validazione ----------------------- */

/** Tutti i campi di tutte le sezioni (non entra nei repeater). */
export function collectFields(schema) {
  return schema.sections.flatMap((section) => section.fields);
}

/** Documento nuovo: `schema.defaults()` + i `default` dei singoli campi dove manca il valore. */
export function buildDefaults(schema) {
  let doc = typeof schema.defaults === 'function' ? schema.defaults() : {};
  for (const field of collectFields(schema)) {
    if (field.type === 'computed' || field.default === undefined) continue;
    if (getPath(doc, fieldPath(field)) === undefined) {
      const value = typeof field.default === 'function' ? field.default(doc) : field.default;
      doc = setPath(doc, fieldPath(field), value);
    }
  }
  return doc;
}

export function isEmptyValue(field, value) {
  if (field.type === 'checkbox') return value !== true;
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/** Errori dei campi obbligatori visibili: [{ id, path, message }]. */
export function validateDoc(schema, doc) {
  const errors = [];
  for (const section of visibleSections(schema, doc)) {
    for (const field of visibleFields(section, doc)) {
      if (!field.required) continue;
      const path = fieldPath(field);
      if (isEmptyValue(field, getPath(doc, path))) {
        errors.push({ id: field.id, path, message: `${field.label || field.id}: campo obbligatorio` });
      }
    }
  }
  return errors;
}
