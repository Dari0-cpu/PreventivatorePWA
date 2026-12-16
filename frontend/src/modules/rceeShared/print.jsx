import React from 'react';
import { formatDateIt } from '../../core/forms/datetime';
import { CheckBox, DataTable } from '../../core/print';

export const BLANK_DATE = '____ / ____ / ________';
export const dateOrBlank = (value) => formatDateIt(value) || BLANK_DATE;
export const withUnit = (value, unit) => (String(value ?? '').trim() ? `${String(value).trim()} ${unit}` : '');

export function formatCivico(civico) {
  const clean = String(civico || '').trim();
  if (!clean) return '';
  if (/^(s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?)$/i.test(clean)) return 's.n.c.';
  if (/^(n°|n\.|num)/i.test(clean)) return clean;
  return `n° ${clean}`;
}

/** Tabella "voce / Sì No NC" delle sezioni B e D. */
export function TriTable({ items, values }) {
  const columns = [
    { id: 'label', label: 'Voce' },
    ...[
      ['si', 'Sì'],
      ['no', 'No'],
      ['nc', 'NC'],
    ].map(([value, label]) => ({
      id: value,
      label,
      width: '12mm',
      align: 'center',
      render: (row) => <CheckBox checked={row.value === value} />,
    })),
  ];
  return <DataTable columns={columns} rows={items.map((item) => ({ label: item.label, value: values?.[item.key] || '' }))} />;
}

/** Riquadro per incollare lo scontrino dell'analizzatore di combustione. */
export function ReceiptBox({ label, strumento, taratura }) {
  return (
    <div
      style={{
        border: '0.35mm dashed #64748b',
        borderRadius: '1.5mm',
        padding: '2.5mm 3mm',
        minHeight: '22mm',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#fafafa',
      }}
    >
      <div className="pk-label">Spazio per allegare lo scontrino dell’analizzatore di combustione ({label})</div>
      <div className="pk-note">
        Strumento: <strong>{strumento || '____________________'}</strong> · Taratura valida fino al:{' '}
        <strong>{taratura ? formatDateIt(taratura) : BLANK_DATE}</strong>
      </div>
    </div>
  );
}
