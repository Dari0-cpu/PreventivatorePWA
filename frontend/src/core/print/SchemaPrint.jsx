import React from 'react';
import { SignMarks } from '../signatures/SignMarks';
import { getPath, resolveOptions, visibleFields, visibleSections } from '../forms/schema';
import { CheckboxGrid, DataTable, DocHeader, FieldGrid, NotesBlock, PhotoGrid, SignatureBlock } from './blocks';
import { PrintDocument, PrintSection } from './PrintDocument';
import { formatFieldValue, readFieldValue } from './values';

const GRID_TYPES = new Set(['text', 'number', 'amount', 'date', 'time', 'datetime', 'select', 'si_no_nc', 'cliente', 'computed']);
const CELL_SKIP = new Set(['firma', 'foto', 'custom', 'repeater']);

const labelOf = (field) => field.print?.label ?? field.label ?? '';

/** Colonna di tabella per un campo figlio di un repeater. */
function repeaterColumns(field, rootDoc) {
  return field.fields
    .filter((child) => !child.print?.hidden && !CELL_SKIP.has(child.type))
    .map((child) => ({
      id: child.id,
      label: labelOf(child),
      width: child.print?.columnWidth,
      align: child.type === 'amount' || child.type === 'number' || child.type === 'computed' ? 'right' : 'left',
      render: (row) => formatFieldValue(child, readFieldValue(child, row), row, rootDoc),
    }));
}

/** Un campo "a blocco" (non da griglia): note, caselle, tabella, firme, foto, custom. */
function renderBlock(field, doc) {
  const value = readFieldValue(field, doc);
  switch (field.type) {
    case 'textarea':
      return <NotesBlock key={field.id} title={labelOf(field)} text={value} minHeight={field.print?.minHeight} />;
    case 'checkbox_group': {
      const selected = Array.isArray(value) ? value : [];
      const items = resolveOptions(field, doc).map((option) => ({
        key: String(option.value),
        label: option.label,
        checked: selected.includes(option.value),
      }));
      return <CheckboxGrid key={field.id} title={labelOf(field)} items={items} columns={field.print?.columns || 3} />;
    }
    case 'repeater': {
      const rows = Array.isArray(value) ? value : [];
      return (
        <div key={field.id} className="pk-block">
          {labelOf(field) ? <div className="pk-label">{labelOf(field)}</div> : null}
          <DataTable
            columns={repeaterColumns(field, doc)}
            rows={rows}
            minRows={field.print?.minRows || 0}
            emptyText={field.print?.emptyText || ''}
          />
        </div>
      );
    }
    case 'foto':
      return <PhotoGrid key={field.id} title={labelOf(field)} photos={Array.isArray(value) ? value : []} columns={field.print?.columns || 2} />;
    case 'custom':
      return typeof field.print?.render === 'function' ? (
        <React.Fragment key={field.id}>{field.print.render(doc, field)}</React.Fragment>
      ) : null;
    default:
      return null;
  }
}

/** Campi di una sezione -> blocchi, raggruppando i campi vicini dello stesso tipo. */
function renderSection(section, doc, schemaHideEmpty) {
  const blocks = [];
  let grid = [];
  let checks = [];
  let signatures = [];

  const flush = () => {
    if (grid.length) blocks.push(<FieldGrid key={`g${blocks.length}`} items={grid} hideEmpty={schemaHideEmpty} />);
    if (checks.length) blocks.push(<CheckboxGrid key={`c${blocks.length}`} items={checks} columns={3} />);
    if (signatures.length) blocks.push(<SignatureBlock key={`s${blocks.length}`} items={signatures} />);
    grid = [];
    checks = [];
    signatures = [];
  };

  for (const field of visibleFields(section, doc)) {
    if (field.print?.hidden) continue;
    const value = readFieldValue(field, doc);

    if (GRID_TYPES.has(field.type)) {
      if (checks.length || signatures.length) flush();
      grid.push({
        key: field.id,
        label: labelOf(field),
        value: formatFieldValue(field, value, doc),
        width: field.print?.width ?? (field.type === 'cliente' ? 1 : 0.5),
        hideEmpty: field.print?.hideEmpty,
      });
    } else if (field.type === 'checkbox') {
      if (grid.length || signatures.length) flush();
      checks.push({ key: field.id, label: field.checkLabel || labelOf(field), checked: value === true });
    } else if (field.type === 'firma') {
      if (grid.length || checks.length) flush();
      signatures.push({ key: field.id, label: labelOf(field), image: value || null });
    } else {
      flush();
      const block = renderBlock(field, doc);
      if (block) blocks.push(block);
    }
  }
  flush();
  return blocks;
}

/**
 * Stampa A4 generata dallo schema: ogni campo nuovo compare in stampa senza altro lavoro.
 *
 * Opzioni in `schema.print`:
 *   layout: 'auto' | Componente   (Componente riceve { schema, doc, issuer } e usa gli stessi mattoncini)
 *   title(doc), subtitle(doc), numberPath, datePath, hideEmpty, footer(doc), keepSectionsTogether
 * Opzioni per campo in `field.print`: width, hidden, label, format(value, doc), hideEmpty, minRows, columns...
 */
export function SchemaPrint(props) {
  return (
    <SignMarks doc={props.doc}>
      <SchemaLayout {...props} />
    </SignMarks>
  );
}

function SchemaLayout({ schema, doc, issuer = {} }) {
  const options = schema.print || {};
  const Layout = options.layout;
  if (Layout && Layout !== 'auto') {
    return React.createElement(Layout, { schema, doc, issuer });
  }

  const title = typeof options.title === 'function' ? options.title(doc) : options.title || schema.title || schema.id;
  const number = getPath(doc, options.numberPath || 'number');
  const date = getPath(doc, options.datePath || 'date');
  const subtitle = typeof options.subtitle === 'function' ? options.subtitle(doc) : options.subtitle;
  const issuerLine = [issuer.name, issuer.address, issuer.vat ? `P.IVA ${issuer.vat}` : ''].filter(Boolean).join(' · ');
  const contactLine = [issuer.phone, issuer.email].filter(Boolean).join(' · ');

  return (
    <PrintDocument
      data-schema={schema.id}
      runningHeader={
        <>
          <span>
            <strong>{issuer.name || ''}</strong> · {title}
            {number ? ` N° ${number}` : ''}
          </span>
          {typeof options.subtitle === 'function' && subtitle ? <span>{subtitle}</span> : null}
        </>
      }
      runningFooter={
        <>
          <span>{issuerLine}</span>
          <span>{typeof options.footer === 'function' ? options.footer(doc) : contactLine}</span>
        </>
      }
    >
      <DocHeader title={title} subtitle={subtitle} number={number} date={date} issuer={issuer} logo={issuer.logo} />
      {visibleSections(schema, doc).map((section) => {
        const blocks = renderSection(section, doc, options.hideEmpty === true);
        if (blocks.length === 0) return null;
        return (
          <PrintSection key={section.id} title={section.title} keepTogether={options.keepSectionsTogether === true}>
            {blocks}
          </PrintSection>
        );
      })}
    </PrintDocument>
  );
}
