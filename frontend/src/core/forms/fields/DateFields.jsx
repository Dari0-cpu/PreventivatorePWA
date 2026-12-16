import React from 'react';
import { nowDate, nowDateTime, nowTime } from '../datetime';

function makeDateField(inputType, now) {
  return function DateLikeField({ id, field, value, onChange, readOnly }) {
    return (
      <div className="sf-unit-row">
        <input
          id={id}
          className="input"
          type={inputType}
          value={value ?? ''}
          readOnly={readOnly}
          min={field.min}
          max={field.max}
          onChange={(event) => onChange(event.target.value)}
        />
        {!readOnly && field.now !== false ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChange(now())}
          >
            Adesso
          </button>
        ) : null}
      </div>
    );
  };
}

export const DateField = makeDateField('date', () => nowDate());
export const TimeField = makeDateField('time', () => nowTime());
export const DateTimeField = makeDateField('datetime-local', () => nowDateTime());
