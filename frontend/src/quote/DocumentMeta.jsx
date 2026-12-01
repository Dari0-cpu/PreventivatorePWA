import React from 'react';
import { Panel } from '../components/Panel';
import { TextField, TextArea } from '../components/Field';
import { INTRO_PRESETS } from './quoteModel';

/** Testata del documento: numero, data, oggetto, titolo e intestazione introduttiva. */
export function DocumentMeta({ quote, onChange }) {
  return (
    <Panel
      step="03"
      eyebrow="Documento"
      title="Testata"
      sub="Numero, data, oggetto, titolo e frase di intestazione del preventivo."
    >
      <div className="grid-3">
        <TextField
          label="Numero preventivo"
          value={quote.quote_number}
          onChange={(value) => onChange('quote_number', value)}
          placeholder="20"
          hint="Il numero che dai tu."
        />
        <TextField
          label="Data"
          value={quote.date}
          onChange={(value) => onChange('date', value)}
          type="date"
        />
        <div className="field">
          <span className="field-label">Riepilogo</span>
          <div className="small muted" style={{ paddingTop: 10 }}>
            {quote.sections.length} {quote.sections.length === 1 ? 'sezione' : 'sezioni'}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <TextArea
          label="Oggetto"
          value={quote.object_title}
          onChange={(value) => onChange('object_title', value)}
          rows={2}
          placeholder="Es. Preventivo di spesa"
          hint="Compare come “OGGETTO:” sotto l’intestazione aziendale."
        />
      </div>

      <div style={{ marginTop: 14 }}>
        <TextField
          label="Titolo (opzionale)"
          value={quote.doc_title || ''}
          onChange={(value) => onChange('doc_title', value)}
          placeholder="Es. Ristrutturazione impianto idraulico e opere murarie"
          hint="Compare subito dopo l’oggetto, scritto grande e in grassetto come l’oggetto."
        />
      </div>

      <div style={{ marginTop: 14 }}>
        <TextArea
          label="Intestazione (opzionale)"
          value={quote.intro_text || ''}
          onChange={(value) => onChange('intro_text', value)}
          rows={2}
          placeholder="Es. A seguito della Vs. cortese richiesta e dal sopralluogo effettuato Vi rimettiamo la nostra migliore offerta."
          hint="Compare più in piccolo e centrata prima delle voci del preventivo."
        />
        <div className="chip-row" style={{ marginTop: 8 }}>
          {INTRO_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="chip"
              onClick={() => onChange('intro_text', preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}