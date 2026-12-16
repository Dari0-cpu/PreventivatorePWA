import React from 'react';
import { PRESET_APPARECCHI_RAEE, createEmptyRaeeItem, getAutoEerCode, getAutoHp } from './model';

/** Aggiunta rapida degli apparecchi più comuni (campo `custom` dello schema). */
export function RaeePresets({ doc, onDocChange, readOnly }) {
  const add = (preset) => {
    const eer = getAutoEerCode(preset.raggruppamento, doc.origine);
    const item = createEmptyRaeeItem(1, doc.origine, {
      raggruppamento: preset.raggruppamento,
      codice_eer: eer,
      caratteristica_hp: getAutoHp(preset.raggruppamento, eer),
      descrizione: preset.descrizione,
      peso_kg: preset.peso_kg,
      gas_recuperato: preset.raggruppamento === 'R1',
    });
    const current = Array.isArray(doc.items) ? doc.items : [];
    // la prima riga ancora vuota si sostituisce, invece di lasciarne una doppia
    const emptyFirst = current.length === 1 && !current[0].descrizione && !current[0].marca_modello;
    onDocChange({ ...doc, items: emptyFirst ? [item] : [...current, item] });
  };

  return (
    <div>
      <span className="field-label">Aggiunta rapida da cantiere</span>
      <div className="chip-row">
        {PRESET_APPARECCHI_RAEE.map((preset) => (
          <button key={preset.label} type="button" className="chip" disabled={readOnly} onClick={() => add(preset)}>
            + {preset.label} ({preset.raggruppamento})
          </button>
        ))}
      </div>
    </div>
  );
}
