import { CheckboxField, CheckboxGroupField, SelectField, SiNoNcField } from './ChoiceFields';
import { DateField, DateTimeField, TimeField } from './DateFields';
import { AmountField, NumberField } from './NumberFields';
import { TextAreaField, TextField } from './TextFields';

/**
 * Registro dei tipi di campo: tipo -> componente.
 * Ogni componente riceve { id, field, value, onChange, doc, onDocChange, readOnly }.
 */
export const FIELD_COMPONENTS = {
  text: TextField,
  textarea: TextAreaField,
  number: NumberField,
  amount: AmountField,
  date: DateField,
  time: TimeField,
  datetime: DateTimeField,
  select: SelectField,
  checkbox: CheckboxField,
  checkbox_group: CheckboxGroupField,
  si_no_nc: SiNoNcField,
};

/** Tipi che occupano tutta la riga del modulo. */
export const FULL_WIDTH_TYPES = new Set([
  'textarea',
  'checkbox_group',
  'repeater',
  'firma',
  'foto',
  'custom',
]);

export function getFieldComponent(type) {
  return FIELD_COMPONENTS[type] || null;
}
