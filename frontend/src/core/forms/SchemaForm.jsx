import React, { useMemo, useState } from 'react';
import { FieldRenderer } from './FieldRenderer';
import { fieldPath, isVisible, schemaTabs, sectionTab, visibleFields, visibleSections } from './schema';
import './forms.css';

/**
 * Modulo generato dallo schema: schede (tab), sezioni richiudibili,
 * condizioni `when(doc)` e campi per tipo. Non tiene il documento: lo riceve
 * (`doc`) e restituisce la copia modificata (`onChange(nextDoc)`).
 *
 * `errors`: elenco di `validateDoc(schema, doc)` da mostrare accanto ai campi.
 */
export function SchemaForm({
  schema,
  doc,
  onChange,
  readOnly = false,
  errors = [],
  activeTab,
  onTabChange,
  className = '',
}) {
  const [ownTab, setOwnTab] = useState(null);
  const [openSections, setOpenSections] = useState({});

  const tabs = useMemo(() => schemaTabs(schema, doc), [schema, doc]);
  const requestedTab = activeTab ?? ownTab;
  const currentTab = tabs.includes(requestedTab) ? requestedTab : tabs[0] || null;

  const errorByPath = useMemo(() => {
    const map = {};
    for (const err of errors) map[err.path] = err.message;
    return map;
  }, [errors]);

  const selectTab = (tab) => {
    setOwnTab(tab);
    onTabChange?.(tab);
  };

  const sections = visibleSections(schema, doc).filter(
    (section) => tabs.length === 0 || sectionTab(schema, section) === currentTab,
  );

  return (
    <div className={`schema-form ${className}`.trim()} data-schema={schema.id}>
      {tabs.length > 0 ? (
        <div className="sf-tabs" role="tablist" aria-label={schema.title || schema.id}>
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={tab === currentTab}
              className={`chip sf-tab${tab === currentTab ? ' is-chip-selected' : ''}`}
              onClick={() => selectTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      ) : null}

      {sections.map((section) => {
        const isOpen = section.collapsible ? (openSections[section.id] ?? !section.collapsed) : true;
        const summary = typeof section.summary === 'function' ? section.summary(doc) : null;
        const fields = visibleFields(section, doc);

        return (
          <section key={section.id} className="section-card sf-section" data-section={section.id}>
            {section.collapsible ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm sf-section-toggle"
                aria-expanded={isOpen}
                onClick={() => setOpenSections((prev) => ({ ...prev, [section.id]: !isOpen }))}
              >
                <span>
                  <strong>{section.title}</strong>
                  {summary ? <span className="muted"> · {summary}</span> : null}
                </span>
                <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
              </button>
            ) : section.title ? (
              <h3 className="sf-section-title">{section.title}</h3>
            ) : null}

            {isOpen ? (
              <div className="sf-grid">
                {fields.map((field) => (
                  <FieldRenderer
                    key={field.id}
                    field={field}
                    doc={doc}
                    onDocChange={onChange}
                    readOnly={readOnly}
                    error={errorByPath[fieldPath(field)]}
                  />
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

export { isVisible };
