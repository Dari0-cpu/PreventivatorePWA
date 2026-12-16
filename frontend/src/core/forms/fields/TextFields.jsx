import React, { useId, useLayoutEffect, useRef } from 'react';
import { useSpeechToText } from '../../../hooks/useSpeechToText';

/** Testo su una riga. `field.suggestions` (elenco di stringhe) propone voci senza vincolare il valore. */
export function TextField({ id, field, value, onChange, readOnly }) {
  const listId = useId();
  const suggestions = Array.isArray(field.suggestions) ? field.suggestions : null;
  return (
    <>
      <input
        id={id}
        className="input"
        type="text"
        list={suggestions ? listId : undefined}
        value={value ?? ''}
        placeholder={field.placeholder || ''}
        autoComplete={field.autoComplete || 'off'}
        readOnly={readOnly}
        maxLength={field.maxLength}
        onChange={(event) => onChange(field.uppercase ? event.target.value.toUpperCase() : event.target.value)}
      />
      {suggestions ? (
        <datalist id={listId}>
          {suggestions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      ) : null}
    </>
  );
}

/** Testo multiriga con dettatura vocale (dove il browser la supporta). */
export function TextAreaField({ id, field, value, onChange, readOnly }) {
  const valueRef = useRef(value);
  useLayoutEffect(() => {
    valueRef.current = value;
  });

  const speech = useSpeechToText({
    onFinalTranscript: (text) => {
      const current = valueRef.current ? String(valueRef.current).trimEnd() : '';
      onChange(current ? `${current} ${text}` : text);
    },
  });

  return (
    <div className="sf-textarea">
      <textarea
        id={id}
        className="textarea"
        rows={field.rows || 3}
        value={value ?? ''}
        placeholder={field.placeholder || ''}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
      />
      {speech.isSupported && !readOnly && field.dictation !== false ? (
        <button
          type="button"
          className={`btn btn-ghost btn-sm sf-mic${speech.isListening ? ' is-listening' : ''}`}
          aria-pressed={speech.isListening}
          onClick={speech.toggle}
        >
          {speech.isListening ? 'Stop dettatura' : 'Detta'}
        </button>
      ) : null}
      {speech.interimTranscript ? <span className="field-hint">{speech.interimTranscript}…</span> : null}
      {speech.error ? <span className="field-hint sf-error">{speech.error}</span> : null}
    </div>
  );
}
