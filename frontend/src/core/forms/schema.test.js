import { describe, expect, it } from 'vitest';
import {
  buildDefaults,
  defineSchema,
  getPath,
  isVisible,
  normalizeOptions,
  schemaTabs,
  setPath,
  validateDoc,
  visibleSections,
  SchemaError,
} from './schema';

const base = () => ({
  id: 'demo',
  sections: [{ id: 's1', title: 'Uno', fields: [{ id: 'nome', type: 'text', label: 'Nome' }] }],
});

describe('getPath / setPath', () => {
  it('legge e scrive percorsi annidati senza mutare l\'originale', () => {
    const doc = { client: { name: 'Rossi' }, n: 1 };
    const next = setPath(doc, 'client.city', 'Roma');
    expect(next).toEqual({ client: { name: 'Rossi', city: 'Roma' }, n: 1 });
    expect(doc.client).toEqual({ name: 'Rossi' });
    expect(getPath(next, 'client.city')).toBe('Roma');
    expect(getPath(doc, 'a.b.c')).toBeUndefined();
  });

  it('crea i livelli mancanti', () => {
    expect(setPath({}, 'a.b.c', 5)).toEqual({ a: { b: { c: 5 } } });
    expect(setPath(null, 'x', 1)).toEqual({ x: 1 });
  });
});

describe('defineSchema', () => {
  it('accetta uno schema valido e lo restituisce', () => {
    const s = base();
    expect(defineSchema(s)).toBe(s);
  });

  it('rifiuta schemi malformati con messaggio chiaro', () => {
    expect(() => defineSchema(null)).toThrow(SchemaError);
    expect(() => defineSchema({ id: 'x', sections: [] })).toThrow(/sections/);
    const dupSection = base();
    dupSection.sections.push({ ...dupSection.sections[0] });
    expect(() => defineSchema(dupSection)).toThrow(/sezione duplicato/);
    const dupField = base();
    dupField.sections[0].fields.push({ id: 'nome', type: 'text', label: 'X' });
    expect(() => defineSchema(dupField)).toThrow(/campo duplicato/);
    const dupPath = base();
    dupPath.sections[0].fields.push({ id: 'altro', path: 'nome', type: 'text', label: 'X' });
    expect(() => defineSchema(dupPath)).toThrow(/percorso dati duplicato/);
  });

  it('controlla tipo, label, opzioni, when e computed', () => {
    const withField = (field) => ({ id: 'd', sections: [{ id: 's', fields: [field] }] });
    expect(() => defineSchema(withField({ id: 'a', type: 'boh', label: 'A' }))).toThrow(/sconosciuto/);
    expect(() => defineSchema(withField({ id: 'a', type: 'text' }))).toThrow(/label/);
    expect(() => defineSchema(withField({ id: 'a', type: 'select', label: 'A' }))).toThrow(/options/);
    expect(() => defineSchema(withField({ id: 'a', type: 'text', label: 'A', when: true }))).toThrow(/when/);
    expect(() => defineSchema(withField({ id: 'a', type: 'computed' }))).toThrow(/compute/);
    expect(() => defineSchema(withField({ id: 'a', type: 'custom' }))).toThrow(/component/);
    expect(() => defineSchema(withField({ id: 'a', type: 'repeater', label: 'R' }))).toThrow(/fields/);
  });
});

describe('condizioni when(doc)', () => {
  it('mostra tutto se manca when e nasconde se è falso o se esplode', () => {
    expect(isVisible({}, {})).toBe(true);
    expect(isVisible({ when: (d) => d.x === 1 }, { x: 1 })).toBe(true);
    expect(isVisible({ when: (d) => d.x === 1 }, { x: 2 })).toBe(false);
    expect(isVisible({ when: (d) => d.a.b }, {})).toBe(false);
  });

  it('filtra sezioni e tab', () => {
    const schema = defineSchema({
      id: 'd',
      sections: [
        { id: 'a', tab: 'Dati', fields: [] },
        { id: 'b', tab: 'Extra', when: (d) => d.extra, fields: [] },
        { id: 'c', fields: [] },
      ],
    });
    expect(schemaTabs(schema, { extra: false })).toEqual(['Dati']);
    expect(schemaTabs(schema, { extra: true })).toEqual(['Dati', 'Extra']);
    expect(visibleSections(schema, { extra: false }).map((s) => s.id)).toEqual(['a', 'c']);
  });
});

describe('buildDefaults', () => {
  it('unisce defaults() e default dei campi senza sovrascrivere', () => {
    const schema = defineSchema({
      id: 'd',
      defaults: () => ({ a: 'x', client: { name: '' } }),
      sections: [
        {
          id: 's',
          fields: [
            { id: 'a', type: 'text', label: 'A', default: 'ignorato' },
            { id: 'b', type: 'text', label: 'B', default: 'bb' },
            { id: 'c', path: 'client.city', type: 'text', label: 'C', default: () => 'Roma' },
            { id: 'calc', type: 'computed', compute: () => 1, default: 9 },
          ],
        },
      ],
    });
    expect(buildDefaults(schema)).toEqual({ a: 'x', b: 'bb', client: { name: '', city: 'Roma' } });
  });
});

describe('validateDoc', () => {
  const schema = defineSchema({
    id: 'd',
    sections: [
      {
        id: 's',
        fields: [
          { id: 'nome', type: 'text', label: 'Nome', required: true },
          { id: 'ok', type: 'checkbox', label: 'Consenso', required: true },
          { id: 'tipi', type: 'checkbox_group', label: 'Tipi', required: true, options: ['a'] },
          { id: 'nascosto', type: 'text', label: 'Nascosto', required: true, when: (d) => d.mostra },
        ],
      },
    ],
  });

  it('segnala solo i campi obbligatori visibili e vuoti', () => {
    const errors = validateDoc(schema, { nome: '  ', ok: false, tipi: [] });
    expect(errors.map((e) => e.id)).toEqual(['nome', 'ok', 'tipi']);
    expect(validateDoc(schema, { nome: 'A', ok: true, tipi: ['a'] })).toEqual([]);
    expect(validateDoc(schema, { nome: 'A', ok: true, tipi: ['a'], mostra: true }).map((e) => e.id)).toEqual([
      'nascosto',
    ]);
  });
});

describe('normalizeOptions', () => {
  it('accetta stringhe e oggetti', () => {
    expect(normalizeOptions(['a', { value: 'b', label: 'Bi' }, { value: 3 }])).toEqual([
      { value: 'a', label: 'a' },
      { value: 'b', label: 'Bi' },
      { value: 3, label: '3' },
    ]);
  });
});

describe('repeater nello schema', () => {
  const rep = (fields) => ({
    id: 'd',
    sections: [{ id: 's', fields: [{ id: 'r', type: 'repeater', label: 'R', fields }] }],
  });

  it('valida i campi figli', () => {
    expect(() => defineSchema(rep([{ id: 'a', type: 'text', label: 'A' }]))).not.toThrow();
    expect(() => defineSchema(rep([{ id: 'a', type: 'boh', label: 'A' }]))).toThrow(/sconosciuto/);
    expect(() =>
      defineSchema(rep([{ id: 'a', type: 'text', label: 'A' }, { id: 'a', type: 'text', label: 'B' }])),
    ).toThrow(/campo duplicato/);
  });

  it('non ammette repeater dentro repeater', () => {
    expect(() =>
      defineSchema(rep([{ id: 'in', type: 'repeater', label: 'In', fields: [{ id: 'a', type: 'text', label: 'A' }] }])),
    ).toThrow(/annidati/);
  });

  it('when riceve anche il documento radice', () => {
    expect(isVisible({ when: (row, root) => row.a && root.b }, { a: 1 }, { b: 1 })).toBeTruthy();
    expect(isVisible({ when: (row, root) => row.a && root.b }, { a: 1 }, { b: 0 })).toBe(false);
  });
});

describe('options come funzione', () => {
  it('lo schema la accetta e resolveOptions/optionLabel la usano con il documento', async () => {
    const { resolveOptions, optionLabel } = await import('./schema');
    const field = { id: 's', type: 'select', label: 'S', options: (doc) => (doc.x ? [{ value: 'a', label: 'Alfa' }] : ['b']) };
    expect(() => defineSchema({ id: 'd', sections: [{ id: 's', fields: [field] }] })).not.toThrow();
    expect(resolveOptions(field, { x: 1 })).toEqual([{ value: 'a', label: 'Alfa' }]);
    expect(resolveOptions(field, {})).toEqual([{ value: 'b', label: 'b' }]);
    expect(optionLabel(field, 'a', { x: 1 })).toBe('Alfa');
  });

  it('rifiuta un onChange che non è una funzione', () => {
    expect(() =>
      defineSchema({ id: 'd', sections: [{ id: 's', fields: [{ id: 'a', type: 'text', label: 'A', onChange: 1 }] }] }),
    ).toThrow(/onChange/);
  });
});
