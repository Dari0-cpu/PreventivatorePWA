import React from 'react';
import {
  addLine,
  addSection,
  appendText,
  computeQuoteTotals,
  duplicateLine,
  moveSection,
  removeLine,
  removeSection,
  updateLine,
  updateSection,
} from './model';
import { SectionEditor } from './SectionEditor';

/** Campo custom: sezioni testuali e computo metrico. */
export function SectionsField({ doc, onDocChange }) {
  const totals = computeQuoteTotals(doc.sections);
  return (
    <div>
      {doc.sections.map((section, index) => (
        <SectionEditor
          key={section.id}
          section={section}
          index={index}
          sectionCount={doc.sections.length}
          sectionAmount={totals.bySection[section.id]?.amount || 0}
          onUpdateSection={(key, value) => onDocChange(updateSection(doc, section.id, key, value))}
          onRemoveSection={() => onDocChange(removeSection(doc, section.id))}
          onMoveSection={(direction) => onDocChange(moveSection(doc, section.id, direction))}
          onAddLine={() => onDocChange(addLine(doc, section.id))}
          onUpdateLine={(lineId, key, value) => onDocChange(updateLine(doc, section.id, lineId, key, value))}
          onDuplicateLine={(lineId) => onDocChange(duplicateLine(doc, section.id, lineId))}
          onRemoveLine={(lineId) => onDocChange(removeLine(doc, section.id, lineId))}
        />
      ))}
      <div className="add-section-bar">
        <button
          type="button"
          className="btn btn-ghost"
          style={{ flex: 1, borderStyle: 'dashed' }}
          onClick={() => onDocChange(addSection(doc, 'textual'))}
        >
          + Aggiungi sezione testuale
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ flex: 1, borderStyle: 'dashed' }}
          onClick={() => onDocChange(addSection(doc, 'boq'))}
        >
          + Aggiungi computo metrico / elenco prezzi
        </button>
      </div>
    </div>
  );
}

/**
 * Pulsanti con testi pronti per un campo di testo. `field.target` è la chiave del documento,
 * `field.presets` [{ label, value }], `field.append` accoda invece di sostituire.
 */
export function PresetsField({ field, doc, onDocChange }) {
  return (
    <div className="chip-row">
      {field.presets.map((preset) => (
        <button
          key={preset.label}
          type="button"
          className="chip"
          onClick={() =>
            onDocChange(
              field.append ? appendText(doc, field.target, preset.value) : { ...doc, [field.target]: preset.value },
            )
          }
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}
