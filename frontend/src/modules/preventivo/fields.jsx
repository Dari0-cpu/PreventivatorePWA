import React, { useState } from 'react';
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
import { PriceHistoryDialog } from './PriceHistoryDialog';
import { insertHistoryLine, insertHistoryWork } from './priceHistory';
import { SectionEditor } from './SectionEditor';

/** Campo custom: sezioni testuali e computo metrico. */
export function SectionsField({ doc, onDocChange }) {
  const totals = computeQuoteTotals(doc.sections);
  const [picker, setPicker] = useState(null); // { kind, sectionId? }
  const pick = (item) => {
    onDocChange(
      picker.kind === 'lines' ? insertHistoryLine(doc, picker.sectionId, item) : insertHistoryWork(doc, item),
    );
    setPicker(null);
  };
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
          onPickLine={() => setPicker({ kind: 'lines', sectionId: section.id })}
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
        <button
          type="button"
          className="btn btn-ghost"
          style={{ flex: 1, borderStyle: 'dashed' }}
          onClick={() => setPicker({ kind: 'works' })}
        >
          Riusa una lavorazione…
        </button>
      </div>
      {picker ? <PriceHistoryDialog kind={picker.kind} onPick={pick} onClose={() => setPicker(null)} /> : null}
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
